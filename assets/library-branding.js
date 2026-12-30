/* Shared library branding. The database is the source of truth; browser defaults are fallbacks. */
(()=>{'use strict';
 const DEFAULT={app_name:'Library Manager',primary_color:'#144e58',secondary_color:'#1d727a',contrast_color:'#c7f5ec',button_style:'gradient',logo_url:null,ui_density:'comfortable',ui_corners:'rounded'};
 const RELEASE_FALLBACK={...DEFAULT,...window.LibraryPublishedFallback};
 // Presets are centrally defined; their three saved colours identify the preset without a schema migration.
 const THEMES=[
  ['executive-blue','Executive Blue','#03267c','#1669f8','#f6f7f9'],
  ['classic-teal','Classic Teal','#144e58','#1d727a','#c7f5ec'],
  ['executive-navy','Executive Navy','#142d4e','#345d85','#d9eaff'],
  ['royal-indigo','Royal Indigo','#4338a0','#6366b5','#e3e2ff'],
  ['emerald-forest','Emerald Forest','#14532d','#278354','#d0f4df'],
  ['oxford-burgundy','Oxford Burgundy','#70263d','#a04d65','#f8dce6'],
  ['midnight-slate','Midnight Slate','#1e293b','#475569','#e2e8f0'],
  ['warm-heritage','Warm Heritage','#78532c','#a47c48','#f9e6c8'],
  ['ocean-blue','Ocean Blue','#164e83','#287bb5','#d9efff']
 ];
 function themeId(a,b,c){
  const match=THEMES.find(t=>t.slice(2).every((v,i)=>v===String([a,b,c][i]).toLowerCase()));
  return match?match[0]:'custom';
 }
 function updateThemeSelector(a,b,c){
  const select=$('appearanceTheme');
  if(!select)return;
  select.value=themeId(a,b,c);
  const custom=$('appearanceCustomColors');if(custom)custom.hidden=select.value!=='custom';
  const swatches=$('appearanceThemeSwatches');
  if(swatches){swatches.style.setProperty('--swatch-primary',a);swatches.style.setProperty('--swatch-secondary',b);swatches.style.setProperty('--swatch-contrast',c);}
 }
 const DARK_SURFACES=['#14212e','#182b3b','#253241','#364354'];
 const $=id=>document.getElementById(id);
 const validHex=v=>/^#[0-9a-fA-F]{6}$/.test(String(v||''));
 const safeName=v=>String(v||'').trim().slice(0,70);
 const safeLogo=v=>typeof v==='string'&&/^https:\/\//i.test(v)?v:null;
 const state={...DEFAULT};
 const legacyColumns='app_name,primary_color,secondary_color,contrast_color,button_style,logo_url';
 const columns=legacyColumns+',ui_density,ui_corners';
 const densities=['compact','comfortable','spacious'];
 const corners=['soft','rounded','pill'];
 const choice=(value,allowed,fallback)=>allowed.includes(value)?value:fallback;
 const densityValue=value=>choice(value,densities,DEFAULT.ui_density);
 const cornerValue=value=>choice(value,corners,DEFAULT.ui_corners);
 const missingAppearanceColumns=error=>/ui_density|ui_corners/i.test(String(error?.message||''))&&/(column|schema cache|field)/i.test(String(error?.message||''));
 let sharedLayoutAvailable=true;
 const cacheKey='library_manager_published_branding_v1';
 const logoTypes={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
 let client=null,session=null,role=null,revision=0,busy=false;
 let published={...DEFAULT},dirty=false,removeLogo=false,previewUrl=null;
 function cachedBranding(){
  try {
   const saved=JSON.parse(localStorage.getItem(cacheKey));
   if(saved&&validHex(saved.primary_color)&&validHex(saved.secondary_color)
      &&['solid','gradient'].includes(saved.button_style))return saved;
  } catch {}
  return null;
 }
 function missingContrastColumn(error){
  return error?.code==='42703'||(/contrast_color/i.test(String(error?.message||error))
   &&/(column|schema cache|field)/i.test(String(error?.message||error)));
 }
 const migrationMessage='The shared contrast colour is unavailable. Contact your library administrator.';
 function publish(settings,{cache=true,source=cache?'live-published':'cached-published'}={}){
  document.documentElement.dataset.brandingSource=source;
  published={...DEFAULT,...settings};
  published.ui_density=densityValue(published.ui_density);published.ui_corners=cornerValue(published.ui_corners);
  if(!validHex(published.contrast_color))published.contrast_color=DEFAULT.contrast_color;
  apply(published);
  if(cache)try{localStorage.setItem(cacheKey,JSON.stringify(published));}catch{}
 }
 function luminance(hex){
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
   .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
   .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 }
 function contrast(x,y){
  const a=luminance(x),b=luminance(y);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 }
 const hexRgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const toHex=channels=>'#'+channels.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
 const blend=(a,b,weight)=>toHex(hexRgb(a).map((value,i)=>value*(1-weight)+hexRgb(b)[i]*weight));
 const ink=color=>contrast(color,'#ffffff')>=contrast(color,'#000000')?'#ffffff':'#000000';
 // Keep tinted dark surfaces dark enough for a common readable foreground, even
 // when the administrator selects a near-white primary or secondary palette.
 function darkBlend(base,accent,weight){
  for(let i=20;i>=0;i--){const value=blend(base,accent,weight*i/20);if(contrast(value,'#ffffff')>=5)return value;}
  return base;
 }
 function readableInk(accent,surfaces){
  const foreground=ink(surfaces[0]);
  for(let step=0;step<=10;step++){
   const color=blend(accent,foreground,step/10);
   if(surfaces.every(surface=>contrast(color,surface)>=4.5))return color;
  }
  return foreground;
 }
 function gradientContrast(a,b,color){
  if(color==='#ffffff')return Math.min(contrast(a,color),contrast(b,color));
  const second=hexRgb(b);
  const darkest=toHex(hexRgb(a).map((channel,i)=>Math.min(channel,second[i])));
  return contrast(darkest,color);
 }
 function actionColors(a,b,style){
  if(style==='solid')return {background:a,foreground:ink(a),adjusted:false};
  const matchingInk=['#ffffff','#000000'].find(color=>gradientContrast(a,b,color)>=4.5);
  const foreground=matchingInk||ink(a);
  let end=b;
  if(!matchingInk){
   for(let step=1;step<=20;step++){
    end=blend(b,a,step/20);
    if(gradientContrast(a,end,foreground)>=4.5)break;
   }
  }
  return {background:`linear-gradient(125deg, ${a}, ${end})`,foreground,adjusted:end!==b};
 }
 // The default mark is inline. The same synchronous artwork supplies the favicon.
 function brandedLogoSource(primary,secondary){
  const markup=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" class="lm-live-logo" aria-hidden="true" focusable="false"><rect class="lm-logo-base" x="2" y="2" width="60" height="60" rx="17" fill="${primary}"/><path d="M13 22c7-2 13-1 19 3 6-4 12-5 19-3v24c-7-2-13-1-19 3-6-4-12-5-19-3Z" fill="none" stroke="${ink(primary)}" stroke-width="3" stroke-linejoin="round"/><path d="M32 25v24M19 29c3-.4 6 .2 9 2m-9 5c3-.4 6 .2 9 2m8-7c3-1.8 6-2.4 9-2m-9 9c3-1.8 6-2.4 9-2" fill="none" stroke="${ink(primary)}" stroke-width="2" stroke-linecap="round"/><path d="M43 9h12v12l-6-3-6 3Z" fill="${secondary}" stroke="${ink(primary)}" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup);
 }
 function setLogoSource(img,url,primary,secondary){
  if(!img)return;
  const parent=img.parentElement;
  const source=url||brandedLogoSource(primary,secondary);
  if(img.getAttribute?.('src')!==source&&img.src!==source)img.src=source;
  img.hidden=!url;
  if(parent)parent.dataset.brandImage=url?'custom':'default';
  img.onerror=url?()=>{if(img.src===source){img.hidden=true;if(parent)parent.dataset.brandImage='default';}}:null;
 }
 function syncFavicon(a,b){
  if(document.documentElement.hasAttribute?.('data-brand-pending'))return;
  const touchIcon=document.querySelector?.('link[rel="apple-touch-icon"]');
  if(touchIcon){const url='/api/mobile-icon?size=192&p='+a.slice(1).toLowerCase()+'&s='+b.slice(1).toLowerCase();if(touchIcon.getAttribute('href')!==url)touchIcon.href=url;}
  const favicon=document.querySelector?.('link[rel="icon"]');
  if(!favicon)return;
  const custom=safeLogo(state.logo_url);
  const source=custom||brandedLogoSource(a,b);
  if(favicon.getAttribute('href')!==source)favicon.href=source;
  if(custom)favicon.removeAttribute('type');else favicon.type='image/svg+xml';
 }
 function generatePalette(settings,dark){
 const a=validHex(settings.primary_color)?settings.primary_color:DEFAULT.primary_color,b=validHex(settings.secondary_color)?settings.secondary_color:DEFAULT.secondary_color,c=validHex(settings.contrast_color)?settings.contrast_color:DEFAULT.contrast_color;
 // Derive the visual system from the saved palette; fixed values below are only initial fallbacks.
 const gradient=actionColors(a,b,'gradient');
 const action=actionColors(a,b,settings.button_style);
 const surface=dark?blend('#182b3b',a,.08):'#ffffff';
 const page=dark?blend('#101923',a,.07):blend('#f5f7f8',a,.025);
 const input=dark?blend('#182736',b,.07):'#ffffff';
 const raised=blend(surface,b,dark?.10:.035);
 const tint=dark?darkBlend(surface,b,.20):blend(surface,b,.10);
 const soft=dark?darkBlend(surface,a,.24):blend(surface,a,.08);
 const softStrong=dark?darkBlend(surface,a,.32):blend(surface,a,.16);
 const text=readableInk(dark?c:'#19242f',[surface,page,input,raised,tint,soft,softStrong]);
 const muted=readableInk(dark?'#c9d2de':'#475569',[surface,page,input,raised,tint,soft,softStrong]);
 const border=blend(surface,a,dark?.44:.25);
 const hover=blend(a,dark?'#ffffff':'#000000',dark?.18:.13);
 const readableAccent=readableInk(a,[surface,page,input,raised,soft,softStrong,tint]);
 const strongBorder=readableInk(b,[surface,page,input,raised]);
 const actionHover=actionColors(blend(a,action.foreground,.06),blend(b,action.foreground,.06),settings.button_style);
 const statusBase={success:'#218052',warning:'#a85d12',error:'#b72f48',info:b};
 const statusTokens={};
 for(const [name,base] of Object.entries(statusBase)){
  const bg=dark?darkBlend(surface,base,.30):blend(surface,base,.10);
  statusTokens['--state-'+name+'-bg']=bg;
  statusTokens['--state-'+name+'-ink']=readableInk(base,[bg]);
  statusTokens['--state-'+name+'-border']=readableInk(base,[bg,surface]);
 }
 const chartColors=[statusBase.success,statusBase.warning,statusBase.error,a,b].map(base=>readableInk(base,[surface]));
 const darkSurfaces=dark?[...DARK_SURFACES,surface,tint,soft,softStrong,blend(surface,b,.1)]:DARK_SURFACES;
 const darkLayerInk=readableInk(c,darkSurfaces);
 const semantic={
 '--palette-light':'#ffffff','--palette-dark':'#000000','--palette-success':statusBase.success,'--palette-warning':statusBase.warning,'--palette-error':statusBase.error,
 '--library-primary':a,'--library-secondary':b,
 '--text-accent':readableAccent,'--border-strong':strongBorder,'--surface-selected':softStrong,
 '--theme-brand-dark':readableAccent,'--theme-brand-on':gradient.foreground,
 '--theme-ink':dark?darkLayerInk:text,'--theme-muted':muted,'--theme-surface':surface,'--theme-surface-soft':soft,
 '--theme-border':border,'--theme-focus':readableAccent,'--theme-gradient':gradient.background,
 '--theme-gradient-subtle':`linear-gradient(125deg,${soft},${softStrong})`,
 '--library-gradient-accent':b,'--lm65-ink':dark?darkLayerInk:text,'--lm65-muted':muted,'--lm65-surface':surface,
 '--lm65-input':input,'--lm65-soft':soft,'--lm65-border':border,
 '--rc67-deep':a,'--rc67-mid':b,'--rc67-sea':readableAccent,'--rc67-paper':surface,'--rc67-ink':text,'--rc67-border':border,'--rc67-muted':muted,
 '--surface-dark-sample':DARK_SURFACES[0],'--text-dark-sample':darkLayerInk,
 '--text-muted-on-dark':readableInk(c,[DARK_SURFACES[0]]),
 '--action-primary-hover':actionHover.background,'--action-primary-hover-text':actionHover.foreground,
 '--surface-hover':soft,'--surface-overlay':blend(page,text,.42),
 '--chart-complete':chartColors[0],'--chart-partial':chartColors[1],'--chart-missing':chartColors[2],
 '--chart-1':chartColors[3],'--chart-2':chartColors[4],
 '--shadow-color':dark?'rgba(0,0,0,.30)':'rgba(0,0,0,.12)',
 '--workspace-panel':surface,'--workspace-raised':raised,'--workspace-field':input,'--workspace-ink':text,'--workspace-muted':muted,'--workspace-focus':readableAccent,'--workspace-line':border,
 ...statusTokens,
 '--app-brand':a,'--app-brand-secondary':b,'--app-brand-hover':hover,
 '--color-primary':a,'--color-secondary':b,'--color-accent':readableAccent,
 '--surface-page':page,'--surface-card':surface,'--surface-input':input,'--surface-raised':raised,
 '--text-primary':text,'--text-muted':muted,'--border-default':border,
 '--surface-brand-soft':soft,'--text-on-brand-soft':ink(soft),
 '--action-primary':action.background,'--action-primary-text':action.foreground,
 '--app-brand-contrast-inverse':readableInk(a,[action.foreground]),
 '--action-hover':hover,'--brand-gradient':gradient.background,
 '--focus-ring':readableAccent,
 '--app-brand-soft':soft,'--app-brand-soft-strong':softStrong,
 '--app-on-soft':dark?darkLayerInk:ink(soft),'--app-on-soft-strong':dark?darkLayerInk:ink(softStrong),
 '--app-brand-border':border,'--app-brand-gradient':gradient.background,
 '--app-on-brand':ink(a),'--app-on-secondary':ink(b),'--app-on-gradient':gradient.foreground,
 '--app-focus-ring':readableAccent,'--app-brand-contrast':ink(a),
 '--app-on-dark-layer':darkLayerInk,
 '--library-action':action.background,'--library-action-text':action.foreground,
 '--library-brand-ink':readableAccent,
 '--library-brand-tint':tint,
 '--navy':a,'--navy2':b,'--navy3':blend(a,'#000000',.28),
 '--accent':a,'--accent2':b,'--ring':b,
 '--primary':a,'--primary-color':a,'--secondary':b,'--secondary-color':b,
 '--brand':a,'--brand2':b,'--brand-primary':a,'--brand-secondary':b,
 '--brand-hover':hover,'--brand-soft':soft,'--brand-border':border,
 '--brand-dark-gradient':gradient.background
 };
 return {semantic,darkLayerInk,action,a,b,c};
 }
 function applyRoot(v){Object.assign(state,{...DEFAULT,...v});const root=document.documentElement;
 const dark=root.dataset.theme==='dark';
 const {semantic,a,b,c}=generatePalette(state,dark);
 for(const [key,value] of Object.entries(semantic))root.style.setProperty(key,value);

 root.dataset.brandButtons=state.button_style==='solid'?'solid':'gradient';
 root.dataset.uiDensity=densityValue(state.ui_density);
 root.dataset.uiCorners=cornerValue(state.ui_corners);
 document.querySelector?.('meta[name="theme-color"]')?.setAttribute('content',a);
 if(a.toLowerCase()!==DEFAULT.primary_color||b.toLowerCase()!==DEFAULT.secondary_color||c.toLowerCase()!==DEFAULT.contrast_color){
  root.dataset.brandCustom='';
 }else delete root.dataset.brandCustom;
 return {root,a,b};
 }
 let startupTimer;
 function reveal(){delete document.documentElement.dataset.brandPending;if(startupTimer){clearTimeout(startupTimer);startupTimer=null;}syncFavicon(validHex(state.primary_color)?state.primary_color:DEFAULT.primary_color,validHex(state.secondary_color)?state.secondary_color:DEFAULT.secondary_color);}
 // Called synchronously in the head, before the stylesheets or any remote scripts.
 function bootstrap(){
  const root=document.documentElement;
  try{root.dataset.theme=localStorage.getItem('library_manager_theme_v2')==='dark'?'dark':'light';}catch{root.dataset.theme='light';}
  const cached=cachedBranding();
  root.dataset.brandingSource=cached?'cached-published':'release-snapshot';
  applyRoot(cached||RELEASE_FALLBACK);
  if(cached){reveal();return;}
  // A first visit cannot know the shared palette yet. Never paint the default branded UI while fetching it.
  root.dataset.brandPending='';
  startupTimer=setTimeout(reveal,5000);
 }
 function apply(v){const {root,a,b}=applyRoot(v);
 const name=safeName(state.app_name)||DEFAULT.app_name;
 document.querySelectorAll('[data-library-brand-name]').forEach(el=>el.textContent=name);
 document.querySelectorAll('[data-library-brand-logo]').forEach(img=>setLogoSource(img,safeLogo(state.logo_url),a,b));
 syncFavicon(a,b);
 document.querySelectorAll('[data-library-brand-home]').forEach(el=>el.setAttribute('aria-label',name+' home'));
 document.title=root.dataset.libraryPageTitle?root.dataset.libraryPageTitle+' | '+name:name+' | Library Workspace';
 }
 function setStatus(message){$('brandStatus').textContent=message;}
 function selectColor(id,fallback){const value=$(id).value;return validHex(value)?value.toLowerCase():fallback;}
 function draftValues(){
  return {
   app_name:safeName($('brandAppName').value),
   primary_color:selectColor('brandPrimary',DEFAULT.primary_color),
   secondary_color:selectColor('brandSecondary',DEFAULT.secondary_color),
   contrast_color:selectColor('brandContrast',DEFAULT.contrast_color),
   button_style:$('brandButtonStyle').value,
   logo_url:removeLogo?null:safeLogo(published.logo_url),
   ui_density:densityValue($('appearanceDensity')?.value??published.ui_density),
   ui_corners:cornerValue($('appearanceCorners')?.value??published.ui_corners)
  };
 }
 function clearLogoFile(){
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=null;
  $('brandLogoFile').value='';
 }
 function renderPreview(){
  const el=$('appearancePreview');
  const draft=draftValues();
  const {primary_color:a,secondary_color:b,contrast_color:c,button_style:style}=draft;
  const previewDark=$('appearancePreviewTheme').value==='dark';
  const {semantic,action,darkLayerInk:darkInk}=generatePalette(draft,previewDark);
  for(const [key,value] of Object.entries(semantic))el.style.setProperty(key,value);
  el.style.setProperty('--preview-primary',a);
  el.style.setProperty('--preview-secondary',b);
  el.style.setProperty('--preview-action',action.background);
  el.style.setProperty('--preview-on-brand',action.foreground);
  el.style.setProperty('--preview-on-dark',darkInk);
  el.dataset.corners=draft.ui_corners;
  el.dataset.previewDensity=draft.ui_density;
  const previewSoft=semantic['--surface-brand-soft'];
  el.style.setProperty('--preview-soft',previewSoft);
  el.style.setProperty('--preview-on-soft',ink(previewSoft));
  el.style.setProperty('--preview-border',semantic['--border-default']);
  el.dataset.previewTheme=$('appearancePreviewTheme').value;
  const badge=$('appearancePreviewLogo');
  setLogoSource(badge,previewUrl||draft.logo_url,a,b);
  $('appearancePreviewName').textContent=draft.app_name||DEFAULT.app_name;
  for(const preset of document.querySelectorAll('.appearance-preset')){
   const selected=preset.dataset.primary===a&&preset.dataset.secondary===b&&preset.dataset.contrast===c;
   preset.setAttribute('aria-pressed',String(selected));
  }
  const swatches=$('appearanceThemeSwatches');if(swatches){swatches.style.setProperty('--swatch-primary',a);swatches.style.setProperty('--swatch-secondary',b);swatches.style.setProperty('--swatch-contrast',c);}
  const status=$('appearanceContrast');
  status.textContent=[action.adjusted
   ?'The gradient is adjusted to keep button text readable.'
   :'The preview action uses readable text contrast.',
   darkInk.toLowerCase()===c.toLowerCase()
    ?'Dark-surface text and icons meet contrast.'
    :'The dark-surface colour is lightened for readable text and icons.'].join(' ');
  status.dataset.warning=String(action.adjusted||darkInk.toLowerCase()!==c.toLowerCase());
 }
 function writeFields(settings){
  $('brandAppName').value=safeName(settings.app_name)||DEFAULT.app_name;
  $('brandPrimary').value=validHex(settings.primary_color)?settings.primary_color:DEFAULT.primary_color;
  $('brandSecondary').value=validHex(settings.secondary_color)?settings.secondary_color:DEFAULT.secondary_color;
  $('brandContrast').value=validHex(settings.contrast_color)?settings.contrast_color:DEFAULT.contrast_color;
  $('brandButtonStyle').value=settings.button_style==='solid'?'solid':'gradient';
  if($('appearanceDensity'))$('appearanceDensity').value=densityValue(settings.ui_density);
  if($('appearanceCorners'))$('appearanceCorners').value=cornerValue(settings.ui_corners);
  updateThemeSelector($('brandPrimary').value,$('brandSecondary').value,$('brandContrast').value);
  renderPreview();
 }
 function resetDraft(settings=published){
  clearLogoFile();
  dirty=false;
  removeLogo=false;
  $('brandDiscard').hidden=true;
  if($('appearanceDraftState'))$('appearanceDraftState').textContent='Published appearance';
  writeFields(settings);
 }
 function queueDraft(message='Preview updated. Save shared branding to publish.'){
  dirty=true;
  $('brandDiscard').hidden=false;
  if($('appearanceDraftState'))$('appearanceDraftState').textContent='Unsaved changes';
  renderPreview();
  setStatus(message);
 }
 function canEdit(){return role==='admin'&&Boolean(session?.user);}
 function syncAccess(){$('brandFields').disabled=busy||!canEdit();}
 async function refresh(){
  if(!client||busy)return;
  const request=++revision;
  try {
   let {data,error}=await client.from('library_app_settings').select(columns).eq('id',1).maybeSingle();
   if(missingAppearanceColumns(error)){
    sharedLayoutAvailable=false;
    ({data,error}=await client.from('library_app_settings').select(legacyColumns).eq('id',1).maybeSingle());
   }else if(!error)sharedLayoutAvailable=true;
   if(request!==revision)return;
   if(error)throw error;
   if(!data)throw Error('Missing shared branding settings.');
   publish(data);
   if($('brandForm')&&!dirty){
    resetDraft();
    setStatus(sharedLayoutAvailable?'Appearance is shared across accounts.':'Shared layout settings require the appearance database upgrade. Existing branding remains available.');
   }
  }catch(error){
   if(request===revision&&canEdit()&&!dirty)setStatus(missingContrastColumn(error)?migrationMessage:'Shared branding is unavailable. Showing last known or release appearance. Reload to retry.');
  }finally{if(request===revision)reveal();}
 }
 function setContext(nextSession,nextRole){
  const changed=session?.user?.id!==nextSession?.user?.id||role!==nextRole;
  session=nextSession;role=nextRole;
  if(!changed||!client)return;
  revision++;
  resetDraft();
  syncAccess();
  setStatus('Branding is shared across accounts.');
  void refresh();
 }
 async function save(event){
  event.preventDefault();
  if(busy||!canEdit())return;
  const draft=draftValues();
  if(!sharedLayoutAvailable){
   if(draft.ui_density!==published.ui_density||draft.ui_corners!==published.ui_corners){setStatus('Shared layout settings require the appearance database upgrade. No changes were saved.');return;}
   delete draft.ui_density;delete draft.ui_corners;
  }
  if(!draft.app_name||!['solid','gradient'].includes(draft.button_style)){
   setStatus('Enter a name and choose an appearance.');
   return;
  }
  const file=$('brandLogoFile').files?.[0];
  const actor=session.user.id;
  const saveRequest=++revision;
  busy=true;syncAccess();
  setStatus('Saving shared branding…');
  try {
   if(file){
    if(!logoTypes[file.type]||file.size>1024*1024)throw Error('Use a PNG, JPG, or WebP logo no larger than 1 MB.');
    const path='branding/library-logo-'+Date.now()+'.'+logoTypes[file.type];
    const bucket=client.storage.from('library-branding');
    const uploaded=await bucket.upload(path,file,{contentType:file.type,upsert:false});
    if(uploaded.error)throw uploaded.error;
    draft.logo_url=safeLogo(bucket.getPublicUrl(path).data?.publicUrl);
    if(!draft.logo_url)throw Error('The uploaded logo has no public URL.');
   }
   if(revision!==saveRequest||!canEdit()||session.user.id!==actor)return;
   const {data,error}=await client.from('library_app_settings').update(draft).eq('id',1).select(sharedLayoutAvailable?columns:legacyColumns).single();
   if(revision!==saveRequest)return;
   if(error)throw error;
   const matches=data&&Object.entries(draft).every(([key,value])=>
    (key.endsWith('_color')?String(data[key]).toLowerCase():data[key])===value);
   if(!matches)throw Error('Saved settings could not be verified.');
   publish(data);
   resetDraft();
   setStatus('Branding saved and applied across the app.');
  }catch(error){
   if(revision===saveRequest)setStatus(missingContrastColumn(error)?migrationMessage:'Unable to save: '+(error.message||String(error)));
  }finally{
   busy=false;syncAccess();
   if(revision!==saveRequest)void refresh();
  }
 }
 function init(sb,currentSession=null,currentRole=null){
  if(client)return;
  client=sb;session=currentSession;role=currentRole;
  const cached=cachedBranding();
  publish(cached||RELEASE_FALLBACK,{cache:false,source:cached?'cached-published':'release-snapshot'});
  new MutationObserver(()=>apply(state)).observe(document.documentElement,{attributeFilter:['data-theme']});
  window.addEventListener('storage',event=>{
   if(event.key!==cacheKey||busy)return;
   const cached=cachedBranding();
   if(!cached)return;
   publish(cached,{cache:false});
   if($('brandForm')&&!dirty)resetDraft();
  });
  if(!$('brandForm')){void refresh();return;}
  $('appearancePreviewTheme').value=document.documentElement.dataset.theme==='dark'?'dark':'light';
  const themeSelect=$('appearanceTheme');
  if(themeSelect){
   for(const [id,name] of THEMES){const option=document.createElement('option');option.value=id;option.textContent=name;themeSelect.append(option);}
   const custom=document.createElement('option');custom.value='custom';custom.textContent='Custom Theme';themeSelect.append(custom);
   themeSelect.addEventListener('change',()=>{
    const preset=THEMES.find(t=>t[0]===themeSelect.value);
    if(preset){$('brandPrimary').value=preset[2];$('brandSecondary').value=preset[3];$('brandContrast').value=preset[4];}
    const customFields=$('appearanceCustomColors');if(customFields)customFields.hidden=themeSelect.value!=='custom';
    queueDraft();
   });
  }
  const gallery=$('appearanceThemeGallery');if(gallery){for(const [id,name,a,b,c] of THEMES){const button=document.createElement('button');button.type='button';button.className='appearance-preset appearance-theme-tile';button.dataset.primary=a;button.dataset.secondary=b;button.dataset.contrast=c;button.style.setProperty('--tile-primary',a);button.style.setProperty('--tile-secondary',b);button.style.setProperty('--tile-contrast',c);button.innerHTML='<span class="appearance-tile-swatch" aria-hidden="true"><i></i><i></i><i></i></span><span>'+name+'</span>';gallery.append(button);}}
  resetDraft();
  syncAccess();
  $('brandForm').addEventListener('submit',save);
  for(const id of ['brandAppName','brandPrimary','brandSecondary','brandContrast','brandButtonStyle']){
   $(id).addEventListener('input',()=>{if(['brandPrimary','brandSecondary','brandContrast'].includes(id)){const sw=$('appearanceThemeSwatches');if(sw){sw.style.setProperty('--swatch-primary',$('brandPrimary').value);sw.style.setProperty('--swatch-secondary',$('brandSecondary').value);sw.style.setProperty('--swatch-contrast',$('brandContrast').value);}}queueDraft();});
  }
  for(const preset of document.querySelectorAll('.appearance-preset')){
   preset.addEventListener('click',()=>{
    $('brandPrimary').value=preset.dataset.primary;
    $('brandSecondary').value=preset.dataset.secondary;
    $('brandContrast').value=preset.dataset.contrast;
    updateThemeSelector(preset.dataset.primary,preset.dataset.secondary,preset.dataset.contrast);
    queueDraft();
   });
  }
  $('appearancePreviewTheme').addEventListener('change',renderPreview);
  for(const id of ['appearanceCorners','appearanceDensity'])$(id)?.addEventListener('change',()=>queueDraft('Layout preview updated. Save shared appearance to publish.'));
  $('brandLogoFile').addEventListener('change',()=>{
   if(previewUrl)URL.revokeObjectURL(previewUrl);
   previewUrl=null;
   const file=$('brandLogoFile').files?.[0];
   if(file&&(!logoTypes[file.type]||file.size>1024*1024)){
    $('brandLogoFile').value='';
    renderPreview();
    setStatus('Use a PNG, JPG, or WebP logo no larger than 1 MB.');
    return;
   }
   if(file){
    removeLogo=false;
    previewUrl=URL.createObjectURL(file);
   }
   queueDraft();
  });
  $('brandRemoveLogo').addEventListener('click',()=>{
   clearLogoFile();
   removeLogo=true;
   queueDraft('Default logo previewed. Save shared branding to publish.');
  });
  $('brandReset').addEventListener('click',()=>{
   clearLogoFile();
   removeLogo=true;
   writeFields(DEFAULT);
   queueDraft('Default branding previewed. Save shared branding to publish.');
  });
  $('brandDiscard').addEventListener('click',()=>{
   resetDraft();
   setStatus('Unsaved branding changes discarded.');
   $('brandAppName').focus();
  });
  void refresh();
 }
 window.LibraryBranding={bootstrap,init,setContext,refresh,apply,generatePalette,themeId};
})();
