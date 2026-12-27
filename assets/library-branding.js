/* Shared library branding. The database is the source of truth; browser defaults are fallbacks. */
(()=>{'use strict';
 const DEFAULT={app_name:'Library Manager',primary_color:'#144e58',secondary_color:'#1d727a',contrast_color:'#c7f5ec',button_style:'gradient',logo_url:null,ui_density:'comfortable',ui_corners:'rounded'};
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
 function publish(settings,{cache=true}={}){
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
 let logoTemplatePromise;
 const logoCache=new Map();
 function brandedLogoSource(primary,secondary){
  const key=primary.toLowerCase()+'|'+secondary.toLowerCase();
  if(logoCache.has(key))return Promise.resolve(logoCache.get(key));
  if(!logoTemplatePromise)logoTemplatePromise=fetch('assets/book-logo.svg').then(response=>{
   if(!response.ok)throw new Error('Unable to load the default library logo.');
   return response.text();
  }).catch(error=>{logoTemplatePromise=null;throw error;});
  return logoTemplatePromise.then(template=>{
   const replacements=[
    ['#144E58',primary],['#1D727A',secondary],['#49A6A3',blend(primary,secondary,.55)],
    ['#9AE7D9',blend(secondary,'#ffffff',.52)],['#43BDBA',secondary],
    ['#174B6B',blend(primary,'#000000',.24)],['#0D6C7F',blend(secondary,primary,.35)]
   ];
   const svg=replacements.reduce((source,[from,to])=>source.replace(new RegExp(from,'gi'),to),template);
   const source='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
   if(logoCache.size>=12)logoCache.delete(logoCache.keys().next().value);
   logoCache.set(key,source);
   return source;
  });
 }
 function setLogoSource(img,url,primary,secondary){
  const request=String((Number(img.dataset.brandLogoRequest)||0)+1);
  img.dataset.brandLogoRequest=request;
  if(url){img.src=url;return;}
  img.src='assets/book-logo.svg';
  brandedLogoSource(primary,secondary).then(source=>{
   if(img.dataset.brandLogoRequest===request)img.src=source;
  }).catch(error=>console.error('Unable to apply the selected palette to the default library logo.',error));
 }
 function apply(v){Object.assign(state,{...DEFAULT,...v});const root=document.documentElement;
 const a=validHex(state.primary_color)?state.primary_color:DEFAULT.primary_color,b=validHex(state.secondary_color)?state.secondary_color:DEFAULT.secondary_color,c=validHex(state.contrast_color)?state.contrast_color:DEFAULT.contrast_color;
 root.style.setProperty('--library-primary',a);root.style.setProperty('--library-secondary',b);
 // Derive the visual system from the saved palette; fixed values below are only initial fallbacks.
 const gradient=actionColors(a,b,'gradient');
 const action=actionColors(a,b,state.button_style);
 const dark=root.dataset.theme==='dark';
 const surface=dark?blend('#182b3b',a,.08):'#ffffff';
 const page=dark?blend('#101923',a,.07):blend('#f5f7f8',a,.025);
 const input=dark?blend('#182736',b,.07):'#ffffff';
 const raised=blend(surface,b,dark?.10:.035);
 const text=readableInk(dark?c:'#19242f',[surface,page,input,raised]);
 const muted=readableInk(dark?'#c9d2de':'#475569',[surface,page,input,raised]);
 const tint=dark?darkBlend(surface,b,.20):blend(surface,b,.10);
 const soft=dark?darkBlend(surface,a,.24):blend(surface,a,.08);
 const softStrong=dark?darkBlend(surface,a,.32):blend(surface,a,.16);
 const border=blend(surface,a,dark?.44:.25);
 const hover=blend(a,dark?'#ffffff':'#000000',dark?.18:.13);
 const readableAccent=readableInk(a,[surface,soft,softStrong]);
 const darkSurfaces=dark?[...DARK_SURFACES,surface,tint,soft,softStrong,blend(surface,b,.1)]:DARK_SURFACES;
 const darkLayerInk=readableInk(c,darkSurfaces);
 const semantic={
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
 for(const [key,value] of Object.entries(semantic))root.style.setProperty(key,value);
 if(dark){
  root.style.setProperty('--lm65-ink',darkLayerInk);
  root.style.setProperty('--theme-ink',darkLayerInk);
 }else{
  root.style.removeProperty('--lm65-ink');
  root.style.removeProperty('--theme-ink');
 }
 root.dataset.brandButtons=state.button_style==='solid'?'solid':'gradient';
 root.dataset.uiDensity=densityValue(state.ui_density);
 root.dataset.uiCorners=cornerValue(state.ui_corners);
 document.querySelector?.('meta[name="theme-color"]')?.setAttribute('content',a);
 if(a.toLowerCase()!==DEFAULT.primary_color||b.toLowerCase()!==DEFAULT.secondary_color||c.toLowerCase()!==DEFAULT.contrast_color){
  root.dataset.brandCustom='';
 }else delete root.dataset.brandCustom;
 const name=safeName(state.app_name)||DEFAULT.app_name;
 document.querySelectorAll('[data-library-brand-name]').forEach(el=>el.textContent=name);
 document.querySelectorAll('[data-library-brand-logo]').forEach(img=>setLogoSource(img,safeLogo(state.logo_url),a,b));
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
  const action=actionColors(a,b,style);
  const darkInk=readableInk(c,DARK_SURFACES);
  el.style.setProperty('--preview-primary',a);
  el.style.setProperty('--preview-secondary',b);
  el.style.setProperty('--preview-action',action.background);
  el.style.setProperty('--preview-on-brand',action.foreground);
  el.style.setProperty('--preview-on-dark',darkInk);
  el.dataset.corners=draft.ui_corners;
  el.dataset.previewDensity=draft.ui_density;
  const previewDark=$('appearancePreviewTheme').value==='dark';
  const previewSurface=previewDark?'#182b3b':'#ffffff';
  const previewSoft=blend(previewSurface,a,previewDark?.24:.08);
  el.style.setProperty('--preview-soft',previewSoft);
  el.style.setProperty('--preview-on-soft',ink(previewSoft));
  el.style.setProperty('--preview-border',blend(previewSurface,a,.25));
  el.dataset.previewTheme=$('appearancePreviewTheme').value;
  const badge=$('appearancePreviewLogo');
  setLogoSource(badge,previewUrl||draft.logo_url,a,b);
  $('appearancePreviewName').textContent=draft.app_name||DEFAULT.app_name;
  for(const preset of document.querySelectorAll('.appearance-preset')){
   const selected=preset.dataset.primary===a&&preset.dataset.secondary===b;
   preset.setAttribute('aria-pressed',String(selected));
  }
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
  renderPreview();
 }
 function resetDraft(settings=published){
  clearLogoFile();
  dirty=false;
  removeLogo=false;
  $('brandDiscard').hidden=true;
  writeFields(settings);
 }
 function queueDraft(message='Preview updated. Save shared branding to publish.'){
  dirty=true;
  $('brandDiscard').hidden=false;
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
   if(request===revision&&canEdit()&&!dirty)setStatus(missingContrastColumn(error)?migrationMessage:'Shared branding is unavailable. Reload this page to retry.');
  }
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
  publish(cachedBranding()||DEFAULT,{cache:false});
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
  resetDraft();
  syncAccess();
  $('brandForm').addEventListener('submit',save);
  for(const id of ['brandAppName','brandPrimary','brandSecondary','brandContrast','brandButtonStyle']){
   $(id).addEventListener('input',()=>queueDraft());
  }
  for(const preset of document.querySelectorAll('.appearance-preset')){
   preset.addEventListener('click',()=>{
    $('brandPrimary').value=preset.dataset.primary;
    $('brandSecondary').value=preset.dataset.secondary;
    $('brandContrast').value=preset.dataset.contrast;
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
 window.LibraryBranding={init,setContext,refresh,apply};
})();
