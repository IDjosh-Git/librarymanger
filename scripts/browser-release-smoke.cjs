'use strict';
// Browser-level smoke checks against the actual generated distribution. No production
// database or external service is contacted; all Supabase responses are synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,firefox,webkit}=require('playwright');
const engine=process.env.LM_BROWSER_ENGINE||'chromium';
assert(['chromium','firefox','webkit'].includes(engine),'Unknown browser engine');
const dist=path.resolve(__dirname,'../dist');
const visualDir=path.resolve(__dirname,'../artifacts/visual');
async function visual(page,name){if(process.env.LM_VISUAL_CAPTURE!=='1')return;await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});fs.mkdirSync(visualDir,{recursive:true});await page.screenshot({path:path.join(visualDir,engine+'-'+name+'.png'),animations:'disabled'});}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const settings={app_name:'Validation Library',primary_color:'#6246a5',secondary_color:'#9c79d6',contrast_color:'#ece0ff',button_style:'solid',logo_url:null,ui_density:'compact',ui_corners:'soft'};
const pick={title:'Validation Book',authors:'Test Author',isbn:'',description:'Synthetic catalogue entry.',why_selected:'Test fixture only.',selection_source:'manual',week_start:'2026-12-21',shelf:'A1'};
const mockSupabase='('+function(settings,pick){
 const role=window.__fixtureRole||null;
 const uid='00000000-0000-0000-0000-000000000001';
 const session=role?{user:{id:uid,email:'fixture@example.invalid'},access_token:'synthetic-fixture',expires_at:4102444800}:null;
 const books=role?[{id:'00000000-0000-0000-0000-000000000003',user_id:uid,record_id:'fixture-copy',book_id:'FIX-001',title:'Validation Copy',authors:'Fixture Author',barcode:'9780140328721',book_status:'Available',shelf_location:'A1',created_at:'2026-12-01T00:00:00Z',updated_at:'2026-12-01T00:00:00Z'}]:[];
 const loans=[];const reservations=role?[{id:'fixture-reservation',member_user_id:uid,book_record_id:'fixture-copy',status:'waiting',created_at:'2026-12-01T00:00:00Z'}]:[];window.__fixtureCalls=[];
 const reviewRows=role==='admin'?[{saveRecordId:'00000000-0000-0000-0000-000000000011',fileName:'ready-cover.jpg',title:'Review fixture ready',authors:'Fixture author',barcode:'',reviewStaged:true},{saveRecordId:'00000000-0000-0000-0000-000000000012',fileName:'unknown-cover.jpg',title:'Re a = % 4 —— 4 — = ¢ i OR — BA WW Rh TN g TE NR',authors:'',barcode:'156098693X',error:'Conflicting ISBN catalogue records.',reviewStaged:true}].map(data=>({user_id:uid,review_key:data.saveRecordId,data,status:'pending',updated_at:'2026-12-01T00:00:00Z'})):[];
 function query(table){
  const filters={};
  const single=async()=>{if(table==='library_app_settings'&&window.__fixtureBrandHold)await window.__fixtureBrandHold;if(table==='library_app_settings'&&window.__fixtureBrandRestricted)return {data:null,error:{status:402,message:'Project restricted'}};return {data:table==='library_app_settings'?settings:null,error:null};};
  const empty=()=>Promise.resolve({data:table==='library_books'?books.map(x=>({...x})):table==='library_loans'?loans.map(x=>({...x})):table==='library_reservations'?reservations.map(x=>({...x})):table==='library_review_queue'?reviewRows.filter(row=>!filters.status||row.status===filters.status).map(x=>({...x,data:{...x.data}})):[],error:null});
  let p;
  p=new Proxy({maybeSingle:single,single,eq:(key,value)=>{filters[key]=value;return p;},then:(resolve,reject)=>empty().then(resolve,reject)},{get(target,key){return key in target?target[key]:()=>p}});
  return p;
 }
 function client(){
  return {auth:{signUp:async({email})=>{window.__fixtureCalls.push({name:'signup',email});return {data:{user:{id:uid},session:null},error:null};},resend:async({email})=>{window.__fixtureCalls.push({name:'resend',email});return {error:null};},resetPasswordForEmail:async email=>{window.__fixtureCalls.push({name:'recovery',email});return {error:null};},signInWithPassword:async()=>({data:{session:null},error:{status:402,message:'Service for this project is restricted due to the following violations: exceed_cached_egress_quota.'}}),getSession:async()=>({data:{session},error:null}),getUser:async()=>({data:{user:session?.user||null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
    from:query,rpc:async(name,args)=>{
      window.__fixtureCalls.push({name,args});
      if(name==='library_resolve_my_role')return {data:role,error:null};
      if(name==='library_my_reservations')return {data:reservations.map(x=>({...x})),error:null};
      if(name==='library_cancel_my_reservation'||name==='library_admin_close_reservation'){
       const record=reservations.find(x=>x.id===args.p_id);
       if(!record||(name==='library_admin_close_reservation'&&(role!=='admin'||record.status!==args.p_expected)))return {data:false,error:null};
       record.status=args.p_target||'cancelled';return {data:true,error:null};
      }
      if(name==='library_lend_copy_atomic'){
       const book=books.find(x=>x.record_id===args.p_record_id);
       if(!['admin','user'].includes(role)||!book||book.book_status!=='Available')return {data:null,error:{message:'Unavailable'}};
       Object.assign(book,{book_status:'Borrowed',borrower_name:args.p_borrower,date_borrowed:args.p_borrowed,due_date:args.p_due});
       loans.push({id:'fixture-loan',user_id:uid,book_record_id:book.record_id,book_id:book.book_id,book_title:book.title,borrower_name:args.p_borrower,date_borrowed:args.p_borrowed,due_date:args.p_due,status:'Borrowed',created_at:'2026-12-01T00:00:00Z'});
       return {data:true,error:null};
      }
      if(name==='library_return_copy_atomic'){
       const book=books.find(x=>x.record_id===args.p_record_id),loan=loans.find(x=>x.book_record_id===args.p_record_id&&x.status==='Borrowed');
       if(!['admin','user'].includes(role)||!loan||!book)return {data:null,error:{message:'Unavailable'}};
       Object.assign(loan,{status:'Returned',return_date:args.p_return_date});
       Object.assign(book,{book_status:'Available',borrower_name:null,date_borrowed:null,due_date:null,return_date:args.p_return_date});
       return {data:true,error:null};
      }
      if(name==='library_daily_admin_report')return {data:{rows:[],total:0,open:0,completed:0,books:0,page:1,page_size:25},error:null};
      return {data:name.includes('spotlight')||name==='library_public_featured_book'?[pick]:[],error:null};
    },
    channel:()=>{const channel={on:()=>channel,subscribe:()=>channel,unsubscribe:()=>Promise.resolve()};return channel;},removeChannel:async()=>{}};
 }
 window.supabase={createClient:client};
}.toString()+')('+JSON.stringify(settings)+','+JSON.stringify(pick)+');';
// Run the accessibility engine against actual rendered pages, never just CSS source.
const axeSource=require.resolve('axe-core/axe.min.js');
const accessibilityFailures=[];
async function auditPage(page,label){
 await page.waitForTimeout(250);
 if(!await page.evaluate(()=>Boolean(window.axe)))await page.addScriptTag({path:axeSource});
 const result=await page.evaluate(async()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));
 const violations=result.violations.map(v=>({rule:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
 console.log('ACCESSIBILITY',JSON.stringify({label,passes:result.passes.length,incomplete:result.incomplete.map(x=>x.id),violations}));
 if(violations.length)accessibilityFailures.push({label,violations});
}
async function switchTheme(page,mode){await page.evaluate(mode=>{if(document.documentElement.dataset.theme!==mode)document.getElementById('themeToggle').click();},mode);await page.waitForFunction(mode=>document.documentElement.dataset.theme===mode,mode);await page.waitForTimeout(350);}
async function reviewContrast(page,label){
 await page.waitForTimeout(250);
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');
  function rgb(color){ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data);}
  const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  const pairs=['#reviewBookSelect','.review-workspace-hero h2','.review-queue-item[aria-pressed=true]','.review-queue-item[aria-pressed=true] small','.scan-title-review-card:not(.review-card-inactive) input','.scan-title-review-card:not(.review-card-inactive) .batch-book-state','.review-stats>span strong','.review-approve-button:not(:disabled)'];
  return pairs.flatMap(selector=>{const el=[...document.querySelectorAll('#review '+selector)].find(x=>x.getClientRects().length);if(!el)return [];const foreground=rgb(getComputedStyle(el).color);let current=el,background=null;while(current){const css=getComputedStyle(current);if(css.backgroundImage!=='none')return [];const candidate=rgb(css.backgroundColor);if(candidate[3]===255){background=candidate;break;}current=current.parentElement;}if(!background)return [];return [{selector,ratio:ratio(foreground,background),foreground,background}];});
 });
 assert(result.length>=5,label+' missing rendered contrast checks');
 for(const pair of result)assert(pair.ratio>=4.5,label+' '+JSON.stringify(pair));
 console.log('RENDERED REVIEW CONTRAST',JSON.stringify({label,checks:result}));
}
async function run(){
 const mobile=require('../lib/endpoint-mobile-branding.cjs');
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/manifest.webmanifest'){res.writeHead(200,{'Content-Type':'application/manifest+json','Cache-Control':'no-store'});res.end(JSON.stringify(mobile.manifest(settings)));return;}
  if(url.pathname==='/api/mobile-icon'){const size=url.searchParams.get('size')==='192'?192:512;res.writeHead(200,{'Content-Type':'image/png'});res.end(mobile.png(size,settings.primary_color,settings.secondary_color,url.searchParams.get('mask')==='1'));return;}
  if(url.pathname==='/api/weekly-pick'&&url.searchParams.get('archive')==='1'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({picks:[{title:'Earlier catalogue pick',authors:'Fixture Author',week_start:'2026-12-14',why_selected:'Earlier fixture recommendation.',selection_source:'ai'},{title:'Earlier manual pick',authors:'Fixture Author',week_start:'2026-12-07',selection_source:'manual'}]}));return;}
  if(url.pathname.startsWith('/api/')){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'fixture'}));return;}
  const file=path.resolve(dist,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  console.log('BROWSER ENGINE',engine);
  browser=await ({chromium,firefox,webkit}[engine]).launch(engine==='chromium'&&process.env.LM_CHROMIUM_BUNDLED!=='1'?{channel:'chrome',headless:true,timeout:30000}:{headless:true,timeout:30000});
  console.log('BROWSER LAUNCHED',engine,browser.version());
  // A real document reload with a synthetic release transition. Disable worker
  // registration here so the no-worker fallback is exercised on every engine.
  await require('./pwa-worker-lifecycle.cjs').validateWorker(browser,engine,dist);
  const updateContext=await browser.newContext({serviceWorkers:'block'});
  let remoteRelease='a'.repeat(32),loadedRelease=remoteRelease,loads=0;
  await updateContext.route('**/update-fixture.html',route=>{loads++;loadedRelease=remoteRelease;return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="lm-release" content="'+loadedRelease+'"><body><script>window.fixtureBusy=true;window.LibraryUpdateCanReload=()=>!window.fixtureBusy;Object.defineProperty(navigator,"serviceWorker",{value:undefined,configurable:true});</script><script src="/assets/pwa-install.js?v=v811"></script></body>'})});
  await updateContext.route('**/release.json',route=>route.fulfill({json:{release:remoteRelease}}));
  const updatePage=await updateContext.newPage();
  await updatePage.goto(origin+'/update-fixture.html');remoteRelease='b'.repeat(32);
  await updatePage.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await updatePage.locator('#lm-update-notice').waitFor({state:'visible'});
  assert.equal(loads,1);assert(await updatePage.locator('#lm-update-notice button').isDisabled());
  await updatePage.evaluate(()=>{window.fixtureBusy=false});
  await updatePage.waitForFunction(()=>document.querySelector('meta[name="lm-release"]').content==='b'.repeat(32),{},{timeout:15000});
  assert.equal(loads,2);await updateContext.close();
  const install=await browser.newContext({viewport:{width:390,height:844},...(engine==='firefox'?{}:{isMobile:true}),hasTouch:true,serviceWorkers:'block'});
  const manifestResponse=await install.request.get(origin+'/manifest.webmanifest');const installManifest=await manifestResponse.json();assert.equal(installManifest.theme_color,settings.primary_color);assert.equal(installManifest.background_color,settings.primary_color);
  for(const icon of installManifest.icons){const response=await install.request.get(origin+icon.src);assert.equal(response.status(),200);const bytes=await response.body();assert.equal(bytes.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
  console.log('Mobile installation manifest and all themed PNG icons passed.');await install.close();
  // Fresh devices under an upstream service restriction retain the public release palette without authenticating.
  const restricted=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
  await restricted.addInitScript(()=>{window.__fixtureBrandRestricted=true});
  await restricted.route('**/*',async route=>{const url=route.request().url();if(url.startsWith(origin+'/'))return route.continue();if(url.includes('/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:mockSupabase});return route.abort()});
  for(const pageName of ['/','/reading-guide.html','/book-of-the-week.html']){
   const page=await restricted.newPage();await page.goto(origin+pageName,{waitUntil:'load'});
   await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-brand-pending'));
   assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--color-primary')),'#123ba6');
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.brandingSource),'release-snapshot');
   assert.match(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'),/p=123ba6&s=2979ff/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('library_manager_published_branding_v1')),null);
   if(pageName==='/')assert(!await page.locator('#libraryArea').isVisible(),'restriction cannot unlock workspace');
   await page.close();console.log('RESTRICTED BRANDING',engine,pageName);
  }
  await restricted.close();
  // Hold the branding response to observe startup before the remote palette arrives.
  for(const cached of [true,false])for(const mode of ['light','dark']){
   const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:390,height:844}});
   await context.addInitScript(({mode,cached,settings})=>{
    localStorage.setItem('library_manager_theme_v2',mode);
    if(cached)localStorage.setItem('library_manager_published_branding_v1',JSON.stringify(settings));
    else localStorage.removeItem('library_manager_published_branding_v1');
    window.__fixtureBrandHold=new Promise(resolve=>{window.__releaseFixtureBrand=resolve;});
   },{mode,cached,settings});
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.includes('/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:mockSupabase});
    return route.abort();
   });
   for(const pageName of ['/','/reading-guide.html','/book-of-the-week.html']){
    const page=await context.newPage();
    await page.goto(origin+pageName,{waitUntil:'domcontentloaded'});
    const initial=await page.evaluate(()=>({logoFill:getComputedStyle(document.querySelector('.lm-logo-base')).fill,oldLogo:!!document.querySelector('img[data-library-brand-logo][src="assets/book-logo.svg"]'),theme:document.documentElement.dataset.theme,primary:getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim(),pending:document.documentElement.hasAttribute('data-brand-pending'),visibility:getComputedStyle(document.body).visibility}));
    assert.equal(initial.theme,mode,pageName);
    assert.equal(initial.oldLogo,false,pageName);if(cached){assert.equal(initial.logoFill,'rgb(98, 70, 165)',pageName);assert.equal(initial.primary,settings.primary_color,pageName);assert.equal(initial.pending,false);assert.equal(initial.visibility,'visible');}
    else {assert.equal(initial.pending,true,pageName);assert.equal(initial.visibility,'hidden');}
    await page.evaluate(()=>window.__releaseFixtureBrand());
    await page.waitForFunction(primary=>!document.documentElement.hasAttribute('data-brand-pending')&&document.documentElement.style.getPropertyValue('--color-primary')===primary,settings.primary_color);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).visibility),'visible');
    assert.equal(await page.locator('.lm-logo-base').first().evaluate(el=>getComputedStyle(el).fill),'rgb(98, 70, 165)');
    console.log('FIRST PAINT',JSON.stringify({pageName,mode,cached,initial}));
    await page.close();
   }
   await context.close();
  }
  for(const mode of ['light','dark']){
   const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:1440,height:900},colorScheme:mode});
   await context.addInitScript(theme=>localStorage.setItem('library_manager_theme_v2',theme),mode);
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.includes('/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:mockSupabase});
    return route.abort();
   });
   for(const pageName of ['/','/reading-guide.html','/book-of-the-week.html']){
    const page=await context.newPage();const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+pageName,{waitUntil:'load',timeout:30000});
    await page.waitForFunction(()=>document.documentElement.dataset.uiDensity==='compact'&&document.documentElement.style.getPropertyValue('--color-primary')==='#6246a5',{},{timeout:15000});
    if(pageName!=='/')await page.locator(pageName.includes('guide')?'#guideTitle':'#spotlightTitle').waitFor({state:'visible'});
    for(const width of [320,360,390,480,540,768,820,896,1024,1280,1440,1920,2560,3840]){
     await page.setViewportSize({width,height:width===320?568:width===360?640:width===896?414:width===768?1024:width>=1920?1080:900});
     const result=await page.evaluate(()=>{
      const root=document.documentElement,hero=document.querySelector('.auth-showcase,.guide-hero,.spotlight-feature,.spotlight-intro');
      const header=document.querySelector('header'),r=header.getBoundingClientRect();
      return {overflow:root.scrollWidth-innerWidth,theme:root.dataset.theme,primary:root.style.getPropertyValue('--color-primary'),density:root.dataset.uiDensity,corners:root.dataset.uiCorners,headerWidth:r.width,bodyWidth:document.body.getBoundingClientRect().width,heroVisible:hero?hero.getBoundingClientRect().width>0:false};
     });
     assert.equal(result.theme,mode,pageName);assert.equal(result.primary,settings.primary_color);assert.equal(result.corners,'soft');
     assert(result.headerWidth>0,pageName+' header not visible');
     assert(result.overflow<=3,JSON.stringify({pageName,width,mode,...result}));
     if(pageName==='/book-of-the-week.html'){
      assert.equal(await page.locator('#bookGuideFab').getAttribute('hidden'),'','V826.2 floating assistant stays hidden');
      assert(await page.locator('#bookGuideFab').isHidden(),'V826.2 floating assistant must not overlay the editorial page');
     }
     if(pageName==='/reading-guide.html'&&(width===390||width===1440)){
      assert.equal(await page.locator('#bookGuideFab').getAttribute('hidden'),null,'V826.2 reading guide launcher state unchanged');
     }
     if(pageName==='/book-of-the-week.html'&&[320,390,1440].includes(width)){
      const discuss=page.locator('#askFeaturedBook'),assistant=page.locator('#bookGuidePanel');
      assert(await discuss.isVisible(),'V826.2 inline discussion button remains available');
      await discuss.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const beforeScroll=await page.evaluate(()=>window.scrollY);
      await discuss.click();await assistant.waitFor({state:'visible'});
      assert(await assistant.evaluate(el=>el.matches(':modal')),'V826.2 assistant must be in native top layer');
      assert(await page.locator('#bookGuideFab').isHidden(),'V826.2 floating launcher remains hidden while assistant is open');
      const closeBounds=await page.locator('#bookGuideClose').evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('#bookGuidePanel').getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight,panel:{x:p.x,y:p.y,w:p.width,h:p.height}}});
      assert(closeBounds.x>=-1&&closeBounds.y>=-1&&closeBounds.right<=closeBounds.width+1&&closeBounds.bottom<=closeBounds.height+1,'V826.2 close button inside viewport '+JSON.stringify(closeBounds));
      assert(await page.locator('#bookGuideClose').evaluate(el=>document.activeElement===el),'V826.2 initial modal focus on close');
      assert.equal(await assistant.evaluate(el=>el.scrollTop),0,'V826.2 modal shell must not scroll');
      if(width===1440){
       await page.locator('#bookGuideInput').focus();
       const focusBounds=await page.locator('#bookGuideClose').evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight,scroll:el.closest('#bookGuidePanel').scrollTop}});
       assert(focusBounds.top>=-1&&focusBounds.bottom<=focusBounds.height+1&&focusBounds.scroll===0,'V826.2 desktop composer focus must not displace modal header '+JSON.stringify(focusBounds));
      }
      await page.locator('#bookGuideClose').click();await assistant.waitFor({state:'hidden'});
      assert(await discuss.isVisible()&&await page.locator('#bookGuideFab').isHidden(),'V826.2 inline assistant closes without restoring floating launcher');
      await page.waitForFunction(y=>Math.abs(window.scrollY-y)<=2,beforeScroll);
      assert(await discuss.evaluate(el=>document.activeElement===el),'V826.2 focus returns to discussion button');
      await discuss.click();await assistant.waitFor({state:'visible'});await page.keyboard.press('Escape');await assistant.waitFor({state:'hidden'});
      assert(await page.locator('#bookGuideFab').isHidden(),'V826.2 launcher remains hidden after Escape');
      await page.waitForFunction(y=>Math.abs(window.scrollY-y)<=2,beforeScroll);
      console.log('V826.2 inline assistant regression passed',mode,width);
     }
     if(pageName==='/book-of-the-week.html'&&(width===390||width===1440)){
      const cover=await page.locator('#spotlightCover').evaluate(el=>{const r=el.getBoundingClientRect(),h=el.closest('.spotlight-feature').getBoundingClientRect();return {width:r.width,height:r.height,inside:r.left>=h.left-1&&r.right<=h.right+1&&r.top>=h.top-1&&r.bottom<=h.bottom+1,fit:getComputedStyle(el).objectFit}});
      assert(cover.inside&&cover.fit==='contain'&&cover.width>=(width===390?210:300)&&cover.height>=(width===390?300:450),'V826.1 enlarged uncropped spotlight cover '+JSON.stringify(cover));
      await page.locator('#v813PublicArchive article').first().waitFor({state:'visible'});assert.equal(await page.locator('#v813PublicArchive article').count(),2);assert.equal(await page.locator('#v813PublicArchive article').first().locator('.v826-archive-source').count(),0);assert.match(await page.locator('#v813PublicArchive article').nth(1).textContent(),/Library editor/);assert.doesNotMatch(await page.locator('main').textContent(),/Automatically curated/i);
     }
     console.log('Browser layout passed',pageName,mode,width);
     if(width===390||width===1440){if(pageName!=='/'){const geometry=await page.evaluate(()=>{const h=document.querySelector('.guide-hero,.spotlight-feature'),r=h.getBoundingClientRect();return {width:r.width,photo:getComputedStyle(h).backgroundImage.includes('library-reading-fallback.jpg'),actions:[...h.querySelectorAll('.spotlight-cta button,.spotlight-cta a,.guide-hero-actions button,.guide-hero-actions a')].filter(x=>x.getBoundingClientRect().width>0).map(x=>x.getBoundingClientRect().height)}});assert(geometry.photo&&geometry.width>0&&geometry.actions.every(x=>x>=43&&x<=100),'V84 editorial '+JSON.stringify(geometry));}await auditPage(page,'public '+pageName+' '+mode+' '+width);}
    }
    assert.deepEqual(errors,[],pageName+' JavaScript errors');
    await page.close();
   }
   const quotaPage=await context.newPage();
   await quotaPage.goto(origin+'/',{waitUntil:'load'});
   assert(await quotaPage.locator('link[data-lm-full]').count()>0,'V819 sign-in only critical styles');
   assert(await quotaPage.evaluate(()=>!window.LibraryReviewExcel&&!window.LibraryIsbnCrop&&!window.LibraryScanDedup&&!window.LibraryScanStream),'V819 review and admin scanner tools are not loaded on sign-in');
   await quotaPage.locator('#bookGuideFab').waitFor({state:'attached'});
   assert(!await quotaPage.locator('#bookGuideFab').isVisible(),'AI must be hidden at sign in');
   assert.equal(await quotaPage.locator('#dashboardTrend .dashboard-chart-day').count(),0,'fresh signed-out access must not render hidden dashboard charts');
   assert.equal(await quotaPage.locator('#bookTable > *').count(),0,'fresh signed-out access must not render hidden inventory');
   assert.equal(await quotaPage.locator('#loanTable > *').count(),0,'fresh signed-out access must not render hidden loan history');
   console.log('V826.3 signed-out render regression passed',mode);
   await quotaPage.evaluate(()=>window.LibraryBookGuide.openGeneral());
   assert(!await quotaPage.locator('#bookGuidePanel').isVisible(),'AI cannot open while signed out');
   for(const [width,height] of [[390,844],[1366,768]]){await quotaPage.setViewportSize({width,height});const fit=await quotaPage.evaluate(()=>({overflow:document.documentElement.scrollHeight-innerHeight,submit:document.getElementById('authSubmit').getBoundingClientRect().bottom,regions:['header','#mainContent','#accountCard','.auth-showcase','.auth-content','.auth-form-heading','#loggedOut','#accountForm','.auth-links','.v815-signin-public','#status'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,Math.round(r.top),Math.round(r.height)]})}));assert(fit.overflow<=3&&fit.submit<=height,'V815 sign-in viewport '+JSON.stringify({width,height,fit}));}
   // V824: both ordinary modes share dimensions and fit normal viewports.
   for(const [width,height] of [[390,844],[1366,768],[1440,900]]){
    await quotaPage.setViewportSize({width,height});
    const geometry=()=>quotaPage.evaluate(()=>{const r=document.getElementById('accountCard').getBoundingClientRect();return {w:r.width,h:r.height,y:r.y,overflow:document.documentElement.scrollHeight-innerHeight,submit:document.getElementById('authSubmit').getBoundingClientRect().bottom}});
    await quotaPage.locator('#showSignIn').click();const sign=await geometry();
    await quotaPage.locator('#showSignUp').click();const create=await geometry();
    assert(Math.abs(sign.w-create.w)<=2&&Math.abs(sign.h-create.h)<=2&&sign.overflow<=3&&create.overflow<=3&&create.submit<=height+2,'V824 unified authentication '+JSON.stringify({width,height,sign,create}));
    if(width===390||width===1440)await visual(quotaPage,'v824-signup-'+mode+'-'+width);
    await quotaPage.locator('#showSignIn').click();
   }
   // V826.3: immediate phone-to-desktop resize must fit even before the
   // next ResizeObserver delivery updates the cached sticky header height.
   await quotaPage.setViewportSize({width:390,height:844});
   await quotaPage.setViewportSize({width:1366,height:768});
   const compactFit=()=>quotaPage.evaluate(()=>{
    const root=document.documentElement,old=root.style.getPropertyValue('--lm-sticky-header-height'),priority=root.style.getPropertyPriority('--lm-sticky-header-height');
    root.style.setProperty('--lm-sticky-header-height','50px');
    try{const r=document.getElementById('accountCard').getBoundingClientRect();return {height:r.height,overflow:root.scrollHeight-innerHeight,submit:document.getElementById('authSubmit').getBoundingClientRect().bottom};}
    finally{if(old)root.style.setProperty('--lm-sticky-header-height',old,priority);else root.style.removeProperty('--lm-sticky-header-height')}
   });
   const compactSign=await compactFit();await quotaPage.locator('#showSignUp').click();const compactCreate=await compactFit();
   assert(compactSign.overflow<=3&&compactCreate.overflow<=3&&compactSign.submit<=768&&compactCreate.submit<=770&&Math.abs(compactSign.height-compactCreate.height)<=2,'V826.3 auth resize independent of cached header height '+JSON.stringify({compactSign,compactCreate}));
   await quotaPage.locator('#showSignIn').click();
   console.log('V826.3 compact auth resize regression passed',mode);
   await quotaPage.evaluate(()=>{window.LibraryNotifications.show('V817 sign-in validation','warn');});assert(await quotaPage.locator('#toast').isHidden());assert.equal(await quotaPage.locator('#status').textContent(),'V817 sign-in validation');await quotaPage.evaluate(()=>window.LibraryNotifications.clear());
   await quotaPage.locator('#showSignUp').click();assert.equal(await quotaPage.locator('#loggedOut').getAttribute('data-access-view'),'signup');
   assert(await quotaPage.locator('#signupFields').isVisible());
   assert(!await quotaPage.locator('#bookGuideFab').isVisible(),'AI must be hidden at registration');
   await quotaPage.locator('[data-select-role="admin"]').click();
   assert(await quotaPage.locator('#signupAdminInvite').isVisible());
   await quotaPage.locator('[data-select-role="user"]').click();
   assert(!await quotaPage.locator('#signupAdminInvite').isVisible());
   for(const width of [390,1440]){await quotaPage.setViewportSize({width,height:900});await auditPage(quotaPage,'signup '+mode+' '+width);assert(await quotaPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3));}
   await quotaPage.locator('#email').fill('fixture@example.invalid');
   await quotaPage.locator('#password').fill('synthetic-password');
   await quotaPage.locator('#confirmPassword').fill('synthetic-password');
   await quotaPage.locator('#authSubmit').click();
   await quotaPage.locator('#accessVerification').waitFor({state:'visible'});
   assert(!await quotaPage.locator('#bookGuideFab').isVisible(),'AI must be hidden during verification');
   assert.equal(await quotaPage.locator('#accessVerificationEmail').textContent(),'fixture@example.invalid');
   assert(!await quotaPage.locator('#libraryArea').isVisible());
   await quotaPage.locator('#resendConfirmation').click();
   await quotaPage.waitForFunction(()=>window.__fixtureCalls.some(c=>c.name==='resend'));
   await auditPage(quotaPage,'email verification '+mode);
   await quotaPage.locator('#accessAlternate').click();
   await quotaPage.locator('#forgotPassword').click();
   assert.equal(await quotaPage.locator('#authSubmit').textContent(),'Send reset link');
   assert(!await quotaPage.locator('#password').isVisible());
   assert(!await quotaPage.locator('#bookGuideFab').isVisible(),'AI must be hidden during password recovery');
   await auditPage(quotaPage,'password recovery '+mode);
   await quotaPage.locator('#authSubmit').click();
   await quotaPage.waitForFunction(()=>window.__fixtureCalls.some(c=>c.name==='recovery'));
   await quotaPage.locator('#accessAlternate').click();
   await quotaPage.locator('#email').fill('fixture@example.invalid');
   await quotaPage.locator('#password').fill('synthetic-password');
   await quotaPage.locator('#authSubmit').click();
   await quotaPage.waitForFunction(()=>document.querySelector('#status').textContent.includes('hosting bandwidth allowance'));
   assert(!await quotaPage.locator('#libraryArea').isVisible(),'quota failure must not unlock workspace');
   assert(!await quotaPage.locator('#bookGuideFab').isVisible(),'AI remains hidden after failed authentication');
   console.log('AUTH AI VISIBILITY',mode,'sign-in, registration, verification, recovery and failed sign-in passed');
   assert(!await quotaPage.locator('#authSubmit').isDisabled(),'sign-in must allow a later retry');
   await quotaPage.close();
   const slowAuth=await context.newPage();
   await slowAuth.route('**/@supabase/supabase-js@*/**',route=>route.abort());
   await slowAuth.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await slowAuth.locator('#showSignUp').click();assert.equal(await slowAuth.locator('#loggedOut').getAttribute('data-access-view'),'signup');assert(await slowAuth.locator('#signupFields').isVisible());
   await slowAuth.locator('#showSignIn').click();assert.equal(await slowAuth.locator('#loggedOut').getAttribute('data-access-view'),'signin');
   assert.equal(await slowAuth.locator('#accountForm').getAttribute('method'),'post');
   await slowAuth.unroute('**/@supabase/supabase-js@*/**');await slowAuth.locator('#status').filter({hasText:'Authentication service unavailable'}).waitFor({state:'visible',timeout:15000});
   await slowAuth.locator('#email').fill('fixture@example.invalid');await slowAuth.locator('#password').fill('fixture-only-password');await slowAuth.locator('#authSubmit').click();
   await slowAuth.waitForFunction(()=>!!window.LibraryNotifications,{},{timeout:15000});assert.equal(await slowAuth.locator('#email').inputValue(),'fixture@example.invalid');assert(!new URL(slowAuth.url()).searchParams.has('password'));await slowAuth.close();
   console.log('Quota restriction message and fail-closed authentication passed',mode);
   const offlinePage=await context.newPage();
   await offlinePage.goto(origin+'/',{waitUntil:'load'});
   await context.setOffline(true);
   await offlinePage.locator('#lm-connection-dialog[open]').waitFor({state:'visible'});
   assert.match(await offlinePage.locator('#lm-connection-title').textContent(),/No internet connection/i);
   await context.setOffline(false);
   await offlinePage.locator('#lm-connection-dialog').waitFor({state:'hidden'});
   let blockConnection=true;await offlinePage.route('**/release.json',async route=>{if(blockConnection)return route.abort();return route.continue()});
   await offlinePage.evaluate(()=>window.LibraryConnection.check());await offlinePage.locator('#lm-connection-dialog[open]').waitFor({state:'visible'});assert.match(await offlinePage.locator('#lm-connection-title').textContent(),/Unable to reach Library Manager/);
   blockConnection=false;await offlinePage.locator('#lm-connection-retry').click();await offlinePage.locator('#lm-connection-dialog').waitFor({state:'hidden'});

   await context.close();
  }
  for(const role of ['admin','user']){
   const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:1440,height:900}});
   await context.addInitScript(r=>{window.__fixtureRole=r;localStorage.setItem('library_manager_theme_v2','light')},role);
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.includes('/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:mockSupabase});
    return route.abort();
   });
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin+'/#'+(role==='admin'?'dashboard':'lend'),{waitUntil:'load'});
   await page.waitForFunction(r=>document.body.dataset.role===r&&document.querySelector('#libraryArea').hidden===false,role,{timeout:15000});
   assert.equal(await page.evaluate(()=>!!window.LibraryScanDedup&&!!window.LibraryScanStream),role==='admin','administrator-only scanner dependencies');
   const allowed=role==='admin'?'dashboard':'lend';
   await page.locator('#'+allowed+'.active').waitFor({state:'visible'});
   assert.equal(await page.locator('link[data-lm-full]').count(),0,'V819 complete original workspace cascade loaded before role-ready page');
   await page.locator('#lmResumeStatus').waitFor({state:'hidden'});assert(!await page.evaluate(()=>document.documentElement.hasAttribute('data-lm-resume')),'resume shell released after initial data load');
   assert(await page.evaluate(()=>!window.LibraryReviewExcel&&!window.LibraryIsbnCrop),'V819 review helper downloads deferred');
   if(role==='admin'){
    await page.waitForFunction(()=>document.getElementById('reviewNavCount').textContent==='2');
    assert(!(await page.locator('#bookTable').textContent()).includes('Validation Copy'),'inactive inventory must not be materialized on dashboard startup');
    assert.equal(await page.locator('#batchResults [data-review-card]').count(),0,'inactive review cards deferred');
    await page.locator('[data-tab="inventory"]:visible').first().click();await page.locator('#bookTable').getByText('Validation Copy',{exact:true}).first().waitFor({state:'visible'});
    await page.locator('[data-tab="review"]:visible').first().click();await page.locator('#batchResults [data-review-card]').first().waitFor({state:'visible'});
    assert.equal(await page.locator('#reviewReadyCount').textContent(),'1');
    await page.locator('[data-tab="dashboard"]:visible').first().click();
    console.log('V826.3 active-module startup rendering passed');
   }
   if(role==='user')assert(await page.locator('[data-tab="dashboard"]').evaluateAll(nodes=>nodes.every(n=>n.hidden)),'member cannot access admin navigation');
   for(const action of ['lend','return'])assert(await page.locator('[data-tab="'+action+'"]:visible').count()>0,role+' missing '+action+' navigation');
   await auditPage(page,role+' initial light');
   await page.waitForFunction(()=>!!window.LibraryPageLoader);
   await page.evaluate(()=>{window.LibraryPageLoader.clear();window.__lmFinishA=window.LibraryPageLoader.begin('Preparing fixture');window.__lmFinishB=window.LibraryPageLoader.begin('Loading fixture');});
   const activity=page.locator('#lmPageLoader');await activity.waitFor({state:'visible'});
   assert.equal(await activity.locator('[data-lm-loader-label]').textContent(),'Loading fixture');assert.equal(await activity.evaluate(el=>getComputedStyle(el).pointerEvents),'none');assert.equal(await activity.count(),1);
   if(role==='admin'){
    for(const mode of ['light','dark']){
     await switchTheme(page,mode);
     for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:844});
      const loader=await activity.evaluate(el=>{const r=el.getBoundingClientRect(),track=el.querySelector('.lm-loader-track'),icon=el.querySelector('.lm-loader-orbit'),style=getComputedStyle(el),progress=getComputedStyle(track,'::after');return {left:r.left,right:r.right,width:r.width,height:r.height,viewport:innerWidth,radius:parseFloat(style.borderRadius),gradient:progress.backgroundImage,orbit:getComputedStyle(icon).backgroundImage,animation:progress.animationName,overflow:el.scrollWidth-el.clientWidth,brand:el.querySelector('[data-library-brand-name]').textContent,role:el.getAttribute('role')};});
      assert(loader.left>=0&&loader.right<=loader.viewport+1&&loader.width>0&&loader.height>=64&&loader.radius>=18&&loader.overflow<=1&&loader.gradient.includes('linear-gradient')&&loader.orbit.includes('conic-gradient')&&loader.animation==='none'&&loader.brand===settings.app_name&&loader.role==='status','V821 premium activity '+JSON.stringify({mode,width,loader}));
      if(width===390)await visual(page,'v821-loader-'+mode);
     }
    }
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>document.documentElement.dataset.lmResume='true');
    const resume=page.locator('#lmResumeStatus');await resume.waitFor({state:'visible'});assert(await activity.isHidden(),'only one visual loader during resume');
    const card=await resume.locator('.lm-resume-card').evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height,viewport:innerWidth,gradient:getComputedStyle(el,'::before').backgroundImage}});
    assert(card.left>=0&&card.right<=card.viewport+1&&card.width>0&&card.height>180&&card.gradient.includes('linear-gradient'),'V821 premium resume '+JSON.stringify(card));
    await visual(page,'v821-resume-dark');await page.evaluate(()=>delete document.documentElement.dataset.lmResume);await activity.waitFor({state:'visible'});
    await page.setViewportSize({width:1440,height:900});await switchTheme(page,'light');
   }
   await page.evaluate(()=>window.__lmFinishB());assert.equal(await activity.locator('[data-lm-loader-label]').textContent(),'Preparing fixture');
   await page.evaluate(()=>window.__lmFinishA());await activity.waitFor({state:'hidden'});
   await page.evaluate(()=>{const done=window.LibraryPageLoader.begin('Fast fixture');done()});await page.waitForTimeout(220);assert(await activity.isHidden(),'fast work should not flash the loader');
   // Test the actual shared notification outlet without mutating any live data.
   const single=await page.evaluate(()=>{const n=window.LibraryNotifications,t=document.getElementById('toast'),s=document.getElementById('status');n.clear();n.show('V817 duplicate check','ok');const first=t.firstChild;n.show('V817   duplicate check','ok');const duplicate=first===t.firstChild&&t.textContent==='V817 duplicate check';const hiddenStatus=getComputedStyle(s).display==='none'&&s.getAttribute('aria-live')==='off';n.show('V817 distinct error','err');const distinct=t.textContent==='V817 distinct error'&&!t.hidden&&t.classList.contains('err');n.show('V817 duplicate check','ok');const interleaved=t.textContent==='V817 distinct error';n.show('Background refresh','',false);const quiet=t.textContent==='V817 distinct error';n.clear();return {duplicate,hiddenStatus,distinct,interleaved,quiet,cleared:t.hidden&&s.textContent===''};});assert(Object.values(single).every(Boolean),'V817 single notification '+JSON.stringify(single));

   if(role==='admin'){
    const customize=page.locator('#dashboardPersonalize summary');const icon=customize.locator(':scope > .app-icon');const before=await icon.boundingBox();await customize.hover();const after=await icon.boundingBox();assert(before&&after&&Math.abs(before.width-after.width)<=1&&Math.abs(before.x-after.x)<=1&&Math.abs(before.y-after.y)<=1,'V824 stable customize hover '+JSON.stringify({before,after}));await customize.click();assert(await page.locator('.v824-personalize-head').isVisible());await visual(page,'admin-v824-customize');await page.locator('.v824-personalize-close').click();assert(!await page.locator('.v88-dashboard-options').isVisible());await customize.click();await page.locator('#dashboardPeriod').selectOption('30');
    assert.equal(await page.locator('#dashboardTrendTitle').textContent(),'Last 30 days');
    assert.equal(await page.locator('#dashboardGrowth .v88-growth-day').count(),30);
    await page.locator('[data-dashboard-widget="growth"]').uncheck();assert(await page.locator('[data-dashboard-section="growth"]').isHidden());
    await page.locator('#dashboardResetView').click();assert.equal(await page.locator('#dashboardPeriod').inputValue(),'7');assert.equal(await page.locator('[data-dashboard-section="growth"]').getAttribute('hidden'),null);
    await page.locator('#dashboardPersonalize summary').click();
    await page.locator('#collectionOverviewLink').click();await page.locator('#collectionOverview.active').waitFor({state:'visible'});
    assert(await page.locator('#dashClassification').isVisible(),'classification on collection page');
    assert(await page.locator('#dashboardGrowth').isVisible(),'growth on collection page');
    await page.locator('#collectionPeriod').selectOption('14');assert.equal(await page.locator('#dashboardGrowth .v88-growth-day').count(),14);
    await page.locator('#collectionOverview [data-gotab="dashboard"]').click();await page.locator('#dashboard.active').waitFor({state:'visible'});
    assert(await page.locator('#dashboardGrowth').isHidden(),'growth removed from operational overview');
    assert.equal(await page.locator('#dashboardPeriod').inputValue(),'14');await page.locator('#dashboardResetView').evaluate(el=>el.click());
   }
   const threadId='22222222-2222-4222-8222-222222222222',otherId='33333333-3333-4333-8333-333333333333';
   let fixtureThreads=[{id:threadId,title:'First fixture conversation'},{id:otherId,title:'Second fixture conversation'}],fixturePresets=[],fixtureShortcuts=null;
   await page.route('**/api/library-ai-history*',async route=>{
    const u=new URL(route.request().url()),id=u.searchParams.get('thread'),thread=fixtureThreads.find(t=>t.id===id);
    if(u.searchParams.get('shortcuts')==='1'){if(route.request().method()==='PATCH')fixtureShortcuts=route.request().postDataJSON().shortcuts;return route.fulfill({json:{shortcuts:fixtureShortcuts}})}
    if(u.searchParams.get('presets')==='1'){if(route.request().method()==='PATCH')fixturePresets=route.request().postDataJSON().presets;return route.fulfill({json:{presets:fixturePresets}})}
    if(route.request().method()==='PATCH'){const patch=route.request().postDataJSON();fixtureThreads=fixtureThreads.map(t=>t.id===id?{...t,...patch}:t);return route.fulfill({json:{thread:fixtureThreads.find(t=>t.id===id)}})}
    if(u.searchParams.get('diagnostics')==='1')return route.fulfill({json:{authenticated:true,role,checks:[{name:'preferences',passed:true},{name:'conversations',passed:true},{name:'metrics',passed:true}]}});
    if(u.searchParams.get('quota')==='1')return route.fulfill({status:role==='admin'?200:403,json:role==='admin'?{openrouter:{status:'reachable',daily:{used:1,limit:50,remaining:49},observedAt:'2027-01-01T00:00:00Z'},gemini:{status:'reachable'},groq:{status:'not-configured'}}:{error:'Administrator access required'}});
    if(u.searchParams.get('metrics')==='1')return route.fulfill({json:{count:2,completed:1,failed:1,p95Ms:250,tokens:42,tokenSamples:1,capped:false}});
    if(u.searchParams.get('export')==='1')return route.fulfill({json:{thread,messages:[{role:'user',content:'Fixture export text'}],truncated:false}});
    return route.fulfill({json:{threads:fixtureThreads,thread:thread||null,messages:[],cloud:true}});
   });
   await page.route('**/api/book-chat',route=>route.fulfill({json:{cloud:true,threadId,reply:'Fixture AI response',mode:'gemini',usage:{totalTokens:42},performance:{elapsedMs:250,providerAttempts:1}}}));
   const fab=page.locator('#quickAssistant');await fab.waitFor({state:'visible'});
   assert.equal(await page.locator('body').getAttribute('data-book-guide-visible'),'true');
   assert(await page.locator('#bookGuideFab').isHidden(),'floating AI must not overlay workspace');
   const launcher=await fab.evaluate(el=>({position:getComputedStyle(el).position,height:el.getBoundingClientRect().height}));
   assert.equal(launcher.position,'static');assert(launcher.height>=43);
   await fab.click();assert.equal(await fab.getAttribute('aria-expanded'),'true');
   assert.equal(await page.locator('#bookGuideSidebar').getAttribute('aria-hidden'),'true','V87 default history collapsed');
   assert.equal(await page.locator('#bookGuidePanel').getAttribute('aria-modal'),'true');
   const aiBounds=await page.locator('#bookGuidePanel').evaluate(el=>{const r=el.getBoundingClientRect();return {centerX:r.x+r.width/2,centerY:r.y+r.height/2,w:innerWidth,h:innerHeight,blur:getComputedStyle(document.getElementById('bookGuideBackdrop')).backdropFilter}});assert(Math.abs(aiBounds.centerX-aiBounds.w/2)<=3&&Math.abs(aiBounds.centerY-aiBounds.h/2)<=3,'V87 centered AI '+JSON.stringify(aiBounds));assert(aiBounds.blur.includes('blur'),'V87 blurred backdrop');await visual(page,role+'-desktop-ai-modal');
   await page.locator('#bookGuideSend').waitFor({state:'visible'});await page.waitForFunction(()=>!document.getElementById('bookGuideSend').disabled);
   await page.locator('#bookGuideInput').fill('Synthetic request');await page.locator('#bookGuideSend').click();
   await page.getByText('Fixture AI response',{exact:true}).waitFor();
   await page.locator('#bookGuideMenu').click();await page.getByRole('button',{name:'Pin Second fixture conversation',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.book-guide-thread-item')?.textContent==='Second fixture conversation');
   page.once('dialog',dialog=>dialog.accept('Renamed fixture'));
   await page.getByRole('button',{name:'Rename Second fixture conversation',exact:true}).click();
   await page.getByRole('button',{name:'Renamed fixture',exact:true}).waitFor();
   const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Export Renamed fixture',exact:true}).click();const downloaded=await downloadPromise;
   assert.match(downloaded.suggestedFilename(),/^library-conversation-/);const downloadedPath=await downloaded.path();assert.match(fs.readFileSync(downloadedPath,'utf8'),/Fixture export text/);
   await page.locator('#bookGuidePerformance summary').click();assert.match(await page.locator('#bookGuidePerformanceStats').textContent(),/42/);assert.match(await page.locator('#bookGuidePerformanceStats').textContent(),/gemini 1/);await page.locator('#bookGuideMetricsRefresh').click();await page.waitForFunction(()=>document.getElementById('bookGuideMetricsHistory').textContent.includes('2 recorded requests'));await page.evaluate(()=>{window.__lmAbortDescriptors=Object.fromEntries(['timeout','any'].map(k=>[k,Object.getOwnPropertyDescriptor(AbortSignal,k)]));for(const k of ['timeout','any'])Object.defineProperty(AbortSignal,k,{configurable:true,value:undefined})});await page.locator('#bookGuideDiagnosticsRun').click();await page.waitForFunction(()=>document.getElementById('bookGuideDiagnosticsStatus').textContent.includes('metrics: read passed'));if(role==='admin'){await page.locator('#bookGuideQuotaRefresh').click();await page.waitForFunction(()=>document.getElementById('bookGuideQuotaStatus').textContent.includes('49 remaining / 50 limit'));}else assert(await page.locator('#bookGuideProviderQuota').isHidden());await page.evaluate(()=>{for(const [k,d] of Object.entries(window.__lmAbortDescriptors||{})){if(d)Object.defineProperty(AbortSignal,k,d);else delete AbortSignal[k]}delete window.__lmAbortDescriptors});
   await page.locator('#bookGuideSidebarClose').click();
   await page.locator('#bookGuideClose').click();assert.equal(await fab.getAttribute('aria-expanded'),'false');
   const reservation=page.locator('#quickReservations');await reservation.waitFor({state:'visible'});assert(await page.locator('#memberReservationsOpen').isHidden());
   await reservation.click();await page.locator('#memberReservationsBackdrop').waitFor({state:'visible'});assert.equal(await page.locator('[data-reservation-filter]').count(),6);if(role==='admin')assert(await page.locator('.v813-reservation-admin').isVisible());else assert(await page.locator('.v813-reservation-admin').isHidden());const cancelReservation=page.locator('.reservation-history-row .reservation-cancel').first();
   await cancelReservation.waitFor({state:'visible'});
   await cancelReservation.click();const confirmation=page.locator('#v813ReservationConfirm');
   await confirmation.waitFor({state:'visible'});assert.equal(await confirmation.locator('h2').textContent(),'Cancel reservation?');
   assert(await confirmation.getByRole('button',{name:'Keep reservation'}).evaluate(el=>document.activeElement===el));
   await page.keyboard.press('Escape');await confirmation.waitFor({state:'hidden'});
   assert(await cancelReservation.evaluate(el=>document.activeElement===el),'cancel action focus restored');
   assert.equal(await page.evaluate(()=>window.__fixtureCalls.filter(c=>c.name==='library_cancel_my_reservation').length),0);
   await cancelReservation.click();await confirmation.waitFor({state:'visible'});await visual(page,role+'-v813-reservation-confirm');
   await confirmation.getByRole('button',{name:'Cancel reservation',exact:true}).click();
   await page.locator('.reservation-history-row').getByText(/Cancelled/).waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>window.__fixtureCalls.filter(c=>c.name==='library_cancel_my_reservation').length),1);
   await page.locator('#memberReservationsBackdrop .reservation-close').click();assert(await page.locator('#memberReservationsBackdrop').isHidden());
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForTimeout(100);
   const workspace=await page.locator('#mainContent .layout').evaluate(el=>{const r=el.getBoundingClientRect(),a=document.getElementById('accountCard').getBoundingClientRect(),b=document.getElementById('libraryArea').getBoundingClientRect();return {left:r.left,right:innerWidth-r.right,border:parseFloat(getComputedStyle(el).borderLeftWidth),gap:b.left-a.right,top:a.top-b.top,padding:parseFloat(getComputedStyle(el).paddingLeft)}});
   assert(workspace.left>=20&&Math.abs(workspace.left-workspace.right)<=3&&workspace.border===1&&workspace.gap>=12&&Math.abs(workspace.top)<=3&&workspace.padding>=12,'V87 desktop workspace '+JSON.stringify(workspace));await visual(page,role+'-desktop-workspace');
   // V823 full-width enclosure on large monitors, no sidebar collection duplicate.
   assert.equal(await page.locator('#workspaceNavigation [data-tab="collectionOverview"]').count(),0);
   for(const width of [1024,1440,1920,2560]){
    await page.setViewportSize({width,height:900});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    const wide=await page.locator('#mainContent>.layout').evaluate(el=>{const r=el.getBoundingClientRect(),s=document.getElementById('accountCard').getBoundingClientRect(),w=document.getElementById('libraryArea').getBoundingClientRect(),c=getComputedStyle(el);return {left:r.left,right:innerWidth-r.right,width:r.width,viewport:innerWidth,sidebar:s.width,workspace:w.width,background:c.backgroundImage,border:parseFloat(c.borderLeftWidth),overflow:document.documentElement.scrollWidth-innerWidth}});
    assert(wide.left>=20&&wide.left<=60&&Math.abs(wide.left-wide.right)<=3&&wide.width>=width-120&&wide.sidebar>=230&&wide.workspace>0&&wide.border===1&&wide.background.includes('gradient')&&wide.overflow<=3,'V823 wide workspace '+JSON.stringify(wide));
    if(width===1920)await visual(page,role+'-v823-wide-workspace');
   }
   if(role==='admin'){const quick=page.locator('#workspaceNavigation .workspace-utilities>summary');assert(await quick.isVisible());assert.equal(await quick.locator(':scope > .lm-disclosure-icon:visible').count(),1,'V823 single quick actions chevron');assert.equal(await quick.locator(':scope > .utility-chevron:visible').count(),0,'V823 legacy chevron hidden');await quick.click();assert(await quick.locator('..').evaluate(el=>el.open),'V823 quick actions expanded');await quick.click();}
   const navNames=await page.locator('#workspaceNavigation button[data-tab]:visible').evaluateAll(nodes=>nodes.map(b=>({name:b.getAttribute('aria-label'),title:b.title})));assert(navNames.every(n=>n.name&&n.title),'V823 accessible compact navigation labels');
   await page.setViewportSize({width:1440,height:900});
   if(role==='admin'){
    await page.locator('#workspaceNavigation [data-tab="dashboard"]').click();
    // V826.3: incremental observers must preserve new/updated messages and disclosures.
    await page.evaluate(()=>{const node=document.createElement('div');node.id='lmIncrementalObserverFixture';node.className='dashboard-surface';node.innerHTML='<p class="dashboard-chart-note" id="lmObserverNote">Short note</p><details><summary>New disclosure</summary><p>Details</p></details>';document.getElementById('dashboard').append(node)});
    const note=page.locator('#lmObserverNote'),toggle=page.locator('#lmIncrementalObserverFixture .compact-insight-toggle'),newDisclosure=page.locator('#lmIncrementalObserverFixture summary');
    await newDisclosure.locator(':scope > .lm-disclosure-icon').waitFor({state:'attached'});
    await note.evaluate(el=>el.textContent='A long dynamic note. '.repeat(9));
    await toggle.waitFor({state:'attached'});assert.equal(await toggle.count(),1);
    await toggle.evaluate(el=>el.click());assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await note.evaluate(el=>el.textContent='Short again');await page.waitForFunction(()=>document.querySelector('#lmIncrementalObserverFixture .compact-insight-toggle')?.hidden===true);
    await note.evaluate(el=>el.textContent='Another long dynamic note. '.repeat(9));await page.waitForFunction(()=>document.querySelector('#lmIncrementalObserverFixture .compact-insight-toggle')?.hidden===false);
    assert.equal(await toggle.count(),1);assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await newDisclosure.locator(':scope > .lm-disclosure-icon').count(),1);
    await page.locator('#lmIncrementalObserverFixture').evaluate(el=>el.remove());console.log('V826.3 incremental workspace observers passed');
    for(const width of [320,390,1024,1440,1920,2560]){
     await page.setViewportSize({width,height:900});
     const cards=await page.locator('#dashboard .dashboard-metric').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {h:r.height,w:r.width,gradient:c.backgroundImage,contained:[...el.children].every(x=>{const b=x.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1})}}));
     assert(cards.length===4&&cards.every(c=>c.h>=44&&c.h<=125&&c.w>0&&c.gradient.includes('gradient')&&c.contained),'V823 compact KPI '+JSON.stringify({width,cards}));
     if(width===390||width===1920)await visual(page,'admin-v823-kpis-'+width);
    }
    await page.setViewportSize({width:1440,height:900});
    await page.locator('#collectionOverviewLink').click();await page.locator('#collectionOverview.active').waitFor({state:'visible'});await page.locator('#collectionOverview [data-gotab="dashboard"]').click();
   }
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   // V821: exercise real document scrolling with a long, synthetic workspace.
   // The sticky sidebar must release at its grid boundary, never cover footer.
   await page.evaluate(()=>{const s=document.createElement('div');s.id='lmStickyTestSpacer';s.style.height='1800px';s.setAttribute('aria-hidden','true');document.getElementById('libraryArea').append(s);window.scrollTo({top:0,behavior:'instant'});});
   // V826.3: observer notifications must update navigation controls and the
   // header offset without causing an uncaught ResizeObserver loop in any engine.
   await page.waitForFunction(()=>document.getElementById('pageUp').disabled&&!document.getElementById('pageDown').disabled);
   await page.evaluate(()=>document.getElementById('pageDown').click());
   await page.waitForFunction(()=>document.getElementById('pageDown').disabled&&!document.getElementById('pageUp').disabled);
   await page.evaluate(()=>document.getElementById('pageUp').click());
   await page.waitForFunction(()=>document.getElementById('pageUp').disabled&&!document.getElementById('pageDown').disabled);
   const readSticky=()=>page.evaluate(()=>{const header=document.querySelector('body > header'),side=document.getElementById('accountCard'),footer=document.querySelector('body > footer.footer'),layout=document.querySelector('#mainContent > .layout'),h=header.getBoundingClientRect(),s=side.getBoundingClientRect(),f=footer.getBoundingClientRect(),l=layout.getBoundingClientRect();return {y:scrollY,viewport:innerHeight,headerTop:h.top,headerBottom:h.bottom,headerPosition:getComputedStyle(header).position,sidebarTop:s.top,sidebarBottom:s.bottom,sidebarHeight:s.height,sidebarPosition:getComputedStyle(side).position,sidebarOverflow:getComputedStyle(side).overflowY,sidebarScrollHeight:side.scrollHeight,sidebarClientHeight:side.clientHeight,layoutBottom:l.bottom,footerTop:f.top,footerBottom:f.bottom,footerText:footer.textContent,footerPosition:getComputedStyle(footer).position};});
   for(const width of [1440,1024,1920,2560]){
    await page.setViewportSize({width,height:720});
    await page.waitForFunction(()=>Math.abs(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lm-sticky-header-height'))-document.querySelector('body > header').getBoundingClientRect().height)<=1);
    await page.evaluate(()=>window.scrollTo({top:350,behavior:'instant'}));await page.waitForTimeout(100);const first=await readSticky();
    await page.evaluate(()=>window.scrollTo({top:650,behavior:'instant'}));await page.waitForTimeout(100);const second=await readSticky();
    assert(first.y>=340&&second.y>=640&&second.y-first.y>=290&&first.headerPosition==='sticky'&&first.sidebarPosition==='sticky'&&Math.abs(first.headerTop)<=2&&Math.abs(second.headerTop)<=2&&Math.abs(first.sidebarTop-second.sidebarTop)<=2&&second.sidebarTop>=second.headerBottom+8&&second.sidebarBottom<=second.viewport+2&&second.sidebarOverflow==='auto','V821 stationary navigation '+JSON.stringify({width,first,second}));
    if(second.sidebarScrollHeight>second.sidebarClientHeight+4){const internal=await page.evaluate(()=>{const s=document.getElementById('accountCard'),y=scrollY;s.scrollTop=100;const result={before:y,after:scrollY,side:s.scrollTop};s.scrollTop=0;return result});assert(internal.side>0&&internal.before===internal.after,'V821 independent sidebar scroll '+JSON.stringify(internal));}
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await page.waitForTimeout(100);const end=await readSticky();
    assert(end.footerPosition!=='fixed'&&end.footerPosition!=='sticky'&&end.footerTop<end.viewport&&end.footerBottom<=end.viewport+3&&end.sidebarBottom<=end.footerTop+2&&end.sidebarBottom<=end.layoutBottom+2&&end.footerText.includes('A calm home for every collection.')&&end.footerText.includes('Shared inventory · Account access'),'V821 footer remains accessible '+JSON.stringify({width,end}));
    if(width===1440)await visual(page,role+'-v821-footer-visible');
   }
   await page.evaluate(()=>{document.getElementById('lmStickyTestSpacer').remove();window.scrollTo({top:0,behavior:'instant'});});
   await page.waitForFunction(()=>document.getElementById('pageUp').disabled);
   assert.deepEqual(errors,[],'V826.3 no ResizeObserver feedback or other workspace errors');
   console.log('V826.3 resize observer feedback regression passed');
   await page.setViewportSize({width:1440,height:900});
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   // V822: real nested native dialogs, backdrop blur and independent scroll.
   await page.evaluate(()=>{const spacer=document.createElement('div');spacer.id='v822ScrollFixture';spacer.style.height='1800px';document.getElementById('libraryArea').append(spacer);window.scrollTo({top:350,behavior:'instant'});const outer=document.createElement('dialog');outer.id='v822Outer';outer.setAttribute('aria-label','Modal scroll test');outer.innerHTML='<div style="max-height:180px;overflow:auto"><button>Start</button><div style="height:640px"></div><button>End</button></div>';document.body.append(outer);outer.showModal();});
   await page.waitForFunction(()=>document.documentElement.classList.contains('lm-modal-locked'));
   const before=await page.evaluate(()=>({y:scrollY,blur:getComputedStyle(document.getElementById('v822Outer'),'::backdrop').backdropFilter}));
   assert(before.y>=340&&before.blur.includes('blur'),'V822 native modal backdrop '+JSON.stringify(before));
   await page.mouse.move(5,200);await page.mouse.wheel(0,400);await page.waitForTimeout(100);
   assert.equal(await page.evaluate(()=>scrollY),before.y,'V822 background wheel locked');
   await page.locator('#v822Outer > div').evaluate(el=>el.scrollTop=200);assert(await page.locator('#v822Outer > div').evaluate(el=>el.scrollTop>0),'V822 internal scrolling');
   await page.evaluate(()=>{const d=document.createElement('dialog');d.id='v822Inner';d.setAttribute('aria-label','Nested confirmation test');d.innerHTML='<button>Confirm</button>';document.body.append(d);d.showModal();});
   await page.locator('#v822Inner').evaluate(el=>el.close());await page.waitForFunction(()=>document.documentElement.classList.contains('lm-modal-locked'));
   await page.locator('#v822Outer').evaluate(el=>el.close());await page.waitForFunction(()=>!document.documentElement.classList.contains('lm-modal-locked'));
   assert.equal(await page.evaluate(()=>scrollY),before.y,'V822 scroll restoration after nested modals');
   await page.evaluate(()=>{for(const id of ['v822Outer','v822Inner','v822ScrollFixture'])document.getElementById(id).remove();window.scrollTo({top:0,behavior:'instant'});});
   assert.equal(await page.locator('#workspaceNavigation .workspace-nav-header').count(),0,'V814 redundant navigation heading removed');
   assert(await page.locator('#accountCard .sidebar-title').isHidden(),'V814 duplicated account header hidden');
   assert(await page.locator('#v813ProfileSettings').isHidden(),'V814 single account settings entry');
   const headings=await page.locator('#workspaceNavigation .v813-group-toggle:visible').evaluateAll(nodes=>nodes.map(el=>({bg:getComputedStyle(el).backgroundImage,color:getComputedStyle(el).color,height:el.getBoundingClientRect().height})));assert(headings.every(h=>h.bg==='none'&&h.height>=24),'V814 quiet accessible group headings '+JSON.stringify(headings));
   const disclosure=page.locator('#workspaceNavigation .v813-group-toggle:visible').first();
   if(await disclosure.count()){const icon=disclosure.locator('.v814-nav-chevron.lm-disclosure-icon');assert.equal(await icon.count(),1);const size=await icon.boundingBox();assert(size.width>=15&&size.height>=15,'V814 chevron drawing area');const expanded=await disclosure.getAttribute('aria-expanded');await disclosure.click();assert.notEqual(await disclosure.getAttribute('aria-expanded'),expanded);await disclosure.click();assert.equal(await disclosure.getAttribute('aria-expanded'),expanded);}
   const inactiveNav=page.locator('#workspaceNavigation .tab:visible:not(.active)').first();
   if(await inactiveNav.count()){await inactiveNav.hover();await page.waitForTimeout(200);const hover=await inactiveNav.evaluate(el=>({background:getComputedStyle(el).backgroundColor,shadow:getComputedStyle(el).boxShadow,transform:getComputedStyle(el).transform}));assert(hover.background!=='rgba(0, 0, 0, 0)'&&hover.transform==='none','V814 nav hover '+JSON.stringify(hover));await visual(page,role+'-v814-nav-hover');}

   await page.locator('#workspaceNavToggle').click();assert.equal(await page.locator('body').getAttribute('data-workspace-nav'),'collapsed');const navIcons=await page.locator('#workspaceNavigation .tab:visible .app-icon').evaluateAll(icons=>icons.map(el=>{const css=getComputedStyle(el),r=el.getBoundingClientRect(),num=k=>parseFloat(css[k])||0;return {width:r.width-num('paddingLeft')-num('paddingRight')-num('borderLeftWidth')-num('borderRightWidth'),height:r.height-num('paddingTop')-num('paddingBottom')-num('borderTopWidth')-num('borderBottomWidth'),opacity:css.opacity,visibility:css.visibility,stroke:css.stroke,background:css.backgroundColor}}));assert(navIcons.length>0&&navIcons.every(i=>i.width>=18&&i.height>=18&&i.opacity==='1'&&i.visibility==='visible'&&i.stroke!=='none'),'V813 compact navigation SVG drawing area '+JSON.stringify(navIcons));const scrollStyle=await page.locator('#accountCard').evaluate(el=>({bar:getComputedStyle(el).scrollbarWidth,overflow:getComputedStyle(el).overflowY}));assert(scrollStyle.bar==='none'&&scrollStyle.overflow==='auto','V824 hidden but scrollable sidebar '+JSON.stringify(scrollStyle));const compact=await page.locator('#accountCard').boundingBox();assert(compact.width<=88,'V87 compact navigation '+JSON.stringify(compact));await visual(page,role+'-desktop-nav-collapsed');await page.locator('#workspaceNavToggle').click();assert.equal(await page.locator('body').getAttribute('data-workspace-nav'),'expanded');
   await page.locator('#commandOpen').click();await page.locator('#commandBackdrop').waitFor({state:'visible'});assert(await page.locator('#commandList button:visible').count()>0);if(role==='user')assert(!(await page.locator('#commandList button:visible').allTextContents()).join(' ').includes('Administrators'));await page.keyboard.press('Escape');assert(await page.locator('#commandBackdrop').isHidden());
   for(const width of [1440,960,390]){
    await page.setViewportSize({width,height:900});await page.locator('#commandOpen').click();
    const geometry=await page.locator('#commandBackdrop .command-dialog').evaluate(el=>{const r=el.getBoundingClientRect(),body=el.querySelector('.v810-command-body');return {width:r.width,x:r.x,viewport:innerWidth,columns:getComputedStyle(body).gridTemplateColumns.split(' ').length,overflow:el.scrollWidth-el.clientWidth}});
    assert(geometry.x>=-2&&geometry.width<=width+2&&geometry.overflow<=3,'V810 search geometry '+JSON.stringify(geometry));assert.equal(geometry.columns,width<768?1:2);
    await page.locator('[data-search-category="books"]').click();await page.locator('#commandSearch').fill('Validation Copy');
    if(role==='admin'){await page.locator('#commandList [data-result-kind="books"]').first().waitFor();assert((await page.locator('#commandList').textContent()).includes('Validation Copy'));await page.locator('#commandSearch').press('ArrowDown');assert.equal(await page.locator('#commandList .v810-key-selected').count(),1);}else{await page.locator('#commandList [data-result-kind="books"]').first().waitFor();assert((await page.locator('#commandList').textContent()).includes('available to borrow'));assert(!(await page.locator('#commandList [data-result-kind="books"]:visible').allTextContents()).join(' ').includes('physical copies'));}
    if(width===1440||width===390)await visual(page,role+'-search-studio-'+width);
    await page.keyboard.press('Escape');assert(await page.locator('#commandBackdrop').isHidden());
   }
   await page.setViewportSize({width:1440,height:900});
   if(role==='admin'){
    await page.locator('[data-tab="inventory"]:visible').first().click();
    for(const width of [1440,960,390]){
     await page.setViewportSize({width,height:900});await page.locator('#toggleColumnFilters').click();await page.locator('#columnFiltersPanel[open]').waitFor();
     const geometry=await page.locator('#columnFiltersPanel').evaluate(el=>{const r=el.getBoundingClientRect(),body=el.querySelector('#inventoryFilterBody');return {x:r.x,width:r.width,columns:getComputedStyle(body).gridTemplateColumns.split(' ').length,overflow:body.scrollWidth-body.clientWidth}});
     assert(geometry.x>=-2&&geometry.width<=width+2&&geometry.overflow<=3,'V810 filter geometry '+JSON.stringify(geometry));assert.equal(geometry.columns,width>1100?3:width>=768?2:1);
     await page.locator('#columnFiltersPanel [data-book-filter="available"]').click();assert((await page.locator('#inventoryFilterResultCount').textContent()).includes('physical copies'));
     await page.locator('#activeFilterChips button').first().click();assert.equal(await page.locator('#columnFiltersPanel [data-book-filter="all"]').getAttribute('aria-pressed'),'true');
     if(width===1440){
      await page.locator('#filterPresetSave').waitFor();await page.waitForFunction(()=>!document.getElementById('filterPresetSave').disabled);await page.locator('#columnFiltersPanel [data-book-filter="available"]').click();
      page.once('dialog',d=>d.accept('Available fixture'));await page.locator('#filterPresetSave').click();await page.waitForFunction(()=>document.getElementById('filterPresetStatus').textContent==='Saved to your account.');
      assert.equal(fixturePresets.length,1);await page.locator('#inventoryFiltersReset').click();await page.locator('#filterPresetSelect').selectOption(fixturePresets[0].id);assert.equal(await page.locator('#columnFiltersPanel [data-book-filter="available"]').getAttribute('aria-pressed'),'true');
     }
     await page.locator('#columnFiltersPanel [data-show-column-values="subject"]').click();await page.locator('#columnValueSearch').waitFor({state:'visible'});await page.locator('#closeColumnValuePicker').click();
     if(width===1440||width===390)await visual(page,role+'-filter-studio-'+width);
     await page.locator('#inventoryFiltersCancel').click();assert(await page.locator('#columnFiltersPanel').isHidden());
    }
    await page.setViewportSize({width:1440,height:900});await page.locator('[data-tab="dashboard"]:visible').first().click();
   }
   await page.locator('#commandOpen').click();await page.waitForFunction(()=>!document.getElementById('commandPinPage').disabled);await page.locator('#commandPinPage').click();await page.waitForFunction(()=>document.getElementById('commandSyncStatus').textContent==='Synced.');assert(fixtureShortcuts.favorites.length===1);await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelectorAll('#v813PinnedLinks > [data-tab]').length===1);const pinnedId=await page.locator('#v813PinnedLinks > [data-tab]').getAttribute('data-tab');assert.equal(await page.locator('#workspaceNavigation [data-tab="'+pinnedId+'"]').count(),1,'V814 pinning must move, not duplicate, a navigation item');
   if(role==='admin'){
    for(const module of ['review','scanned','notifications','history','attendance']){
     await page.locator('[data-tab="'+module+'"]:visible').first().click();if(module==='review'){const disclosure=page.locator('#reviewQueueTools');assert(!(await disclosure.evaluate(el=>el.open)),'V821 initial Review tools closed');await disclosure.locator(':scope > summary').click();}await page.locator('[data-module-filter="'+module+'"]').click();assert(await page.locator('#moduleFilterDialog').isVisible());
     const draft=page.locator('#moduleFilterFields input,#moduleFilterFields select').first();const original=await draft.inputValue();await page.locator('#moduleFilterReset').click();await page.locator('#moduleFilterCancel').click();assert(await page.locator('#moduleFilterDialog').isHidden());
     await page.locator('[data-module-filter="'+module+'"]').click();assert.equal(await page.locator('#moduleFilterFields input,#moduleFilterFields select').first().inputValue(),original);await page.locator('#moduleFilterApply').click();assert(await page.locator('#moduleFilterDialog').isHidden());if(module==='review')await page.locator('#reviewQueueTools > summary').click();
    }
    await page.locator('[data-tab="dashboard"]:visible').first().click();
   }
   if(role==='admin'){await page.locator('[data-tab="inventory"]:visible').first().click();assert.equal(await page.locator('#v813TotalCopies').textContent(),'1');await page.locator('#clearFilters').click();await page.locator('#viewTable').click();const selected=page.locator('#bookTable [data-v813-select]').first();await selected.check();assert((await page.locator('#v813InventoryExportSelection').textContent()).includes('(1)'));await selected.uncheck();assert(await page.locator('#v813InventoryExportSelection').isDisabled());await page.locator('#v813InventorySelectPage').click();assert((await page.locator('#v813InventoryExportSelection').textContent()).includes('(1)'));await page.locator('#v813InventoryClearSelection').click();await page.locator('[data-tab="dashboard"]:visible').first().click()}
   console.log('V813 navigation and inventory selection verified',role);
   console.log('V810 search and filter studio passed',role);
   console.log('AI LAUNCHER',JSON.stringify({role,...launcher}));
   await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));await visual(page,role+'-workspace-mobile');await page.setViewportSize({width:1440,height:900});
   if(role==='admin'){
    await page.locator('[data-tab="review"]:visible').first().click();
    await page.locator('#review.active').waitFor({state:'visible'});
    await page.locator('#reviewCloudRefresh').click();
    await page.locator('#review .review-queue-item').first().waitFor({state:'visible'});
    assert.equal(await page.locator('#reviewReadyCount').textContent(),'1');
    assert.equal(await page.locator('#reviewIncompleteCount').textContent(),'1');
    await page.locator('#review .review-queue-item').nth(1).click();
    assert(await page.locator('#review .scan-title-review-card:not(.review-card-inactive) .review-approve-button').isDisabled());
    const uncertain=page.locator('#review .scan-title-review-card:visible');
    assert.equal(await uncertain.locator('.batch-book-state').textContent(),'Verify details');
    assert(await uncertain.locator('[data-review-verification]').isVisible());
    assert.equal(await uncertain.locator('[data-review-verify]').getAttribute('aria-pressed'),'false');
    await page.locator('#review .review-queue-item').first().click();
    assert(!await page.locator('#review .scan-title-review-card:not(.review-card-inactive) .review-approve-button').isDisabled());
    await page.locator('#review [data-review-view]').click();
    assert.equal(await page.locator('#review .scan-title-review-card:visible').count(),2);
    // Exercise every pending card, not only the currently selected editor.
    for(const size of ['standard','xlarge']){
     await page.evaluate(size=>window.LibraryBranding.setTextSize(size),size);
     for(const width of [320,360,390,540,768,1024,1440]){
      await page.setViewportSize({width,height:900});
      const cards=page.locator('#review .scan-title-review-card:visible');
      assert.equal(await cards.count(),2);
      for(const card of await cards.all()){
       for(const summary of await card.locator('details>summary').all())if(await summary.isVisible()&&!(await summary.locator('..').getAttribute('open')!==null))await summary.click();
       const g=await card.evaluate(el=>{const rect=el.getBoundingClientRect(),form=el.querySelector('form').getBoundingClientRect(),cover=el.querySelector('.review-cover-column').getBoundingClientRect();const controls=[...el.querySelectorAll('input,select,button,summary')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility==='visible').map(x=>{const b=x.getBoundingClientRect();return {tag:x.tagName,label:x.textContent.trim().slice(0,50),left:b.left,right:b.right,height:b.height};});const fields=[...el.querySelectorAll('.review-extra-fields .batch-book-field input')].filter(x=>x.getClientRects().length).map(x=>{const b=x.getBoundingClientRect(),group=x.closest('details').getBoundingClientRect();return {inside:b.left>=group.left-1&&b.right<=group.right+1,weight:getComputedStyle(x).fontWeight}});return {width:rect.width,left:rect.left,right:rect.right,formWidth:form.width,coverWidth:cover.width,controls,fields,summaryBorder:getComputedStyle(el.querySelector('.scan-card-more summary')).borderLeftWidth,overflow:document.documentElement.scrollWidth-innerWidth};});
       const compactReview=await card.evaluate(el=>{const f=el.querySelector('form').getBoundingClientRect(),cover=el.querySelector('.review-cover-column').getBoundingClientRect(),tools=el.querySelector('.multi-photo-review').getBoundingClientRect();return {full:tools.width>=f.width-4,below:tools.top>=cover.bottom-2,coverHeight:cover.height};});assert(compactReview.full&&compactReview.below&&compactReview.coverHeight<=230,'V818 compact review '+JSON.stringify(compactReview));
       assert(g.left>=-2&&g.right<=width+2&&g.overflow<=3&&g.formWidth>0&&g.summaryBorder==='0px'&&g.fields.every(x=>x.inside&&Number(x.weight)<=500)&&g.controls.every(x=>x.left>=g.left-2&&x.right<=g.right+2&&x.height>=43),'V852 review '+JSON.stringify({size,width,g}));
       console.log('V852 REVIEW',JSON.stringify({engine,size,width,cardWidth:g.width,formWidth:g.formWidth,controls:g.controls.length}));
       if(width===390&&size==='standard'){
        await card.locator('.scan-card-more').scrollIntoViewIfNeeded();
        assert(!(await page.locator('#toast').isVisible())||! /^(Shared library loaded:|Loading the shared library)/.test(await page.locator('#toast').textContent()),'routine load message must not cover review');
        await visual(page,'review-'+await card.getAttribute('data-review-card')+'-details');
       }
       for(const summary of await card.locator('details[open]>summary').all())if(await summary.isVisible())await summary.click();
      }
     }
    }
    await page.evaluate(()=>window.LibraryBranding.setTextSize('standard'));
    await page.setViewportSize({width:1440,height:900});
    await page.locator('#review [data-review-view]').click();
    const reviewToolsDefault=page.locator('#reviewQueueTools'),reviewBulkDefault=page.locator('#reviewBulkTools');
    for(const width of [1440,390,320,1440]){
     await page.setViewportSize({width,height:900});
     assert(!(await reviewToolsDefault.evaluate(el=>el.open))&&!(await reviewBulkDefault.evaluate(el=>el.open)),'V821 search and bulk tools collapsed on all initial viewports');
     assert(await page.locator('#scanReviewSearch').isHidden(),'V821 collapsed search is hidden');
     assert(await reviewToolsDefault.locator(':scope > summary').isVisible(),'V821 disclosure remains discoverable');
    }
    await reviewToolsDefault.locator(':scope > summary').click();
    assert(await page.locator('#scanReviewSearch').isVisible()&&!(await reviewBulkDefault.evaluate(el=>el.open)),'V821 expand search without opening bulk actions');
    await page.setViewportSize({width:390,height:844});assert(await reviewToolsDefault.evaluate(el=>el.open),'V821 resize preserves expanded tools');
    await reviewToolsDefault.locator(':scope > summary').click();assert(await page.locator('#scanReviewSearch').isHidden());
    await visual(page,'v821-review-tools-default-collapsed');
    await page.setViewportSize({width:1440,height:900});
    assert(!(await reviewToolsDefault.evaluate(el=>el.open)),'V821 resize preserves collapsed tools');
    await reviewToolsDefault.locator(':scope > summary').click();
    await page.locator('#scanReviewSearch').fill('unknown-cover');
    await page.waitForFunction(()=>document.querySelectorAll('#review .review-queue-item').length===1);
    assert.equal(await page.locator('#reviewPrioritySummary').textContent(),'Showing 1 of 2 pending books');
    await page.locator('#reviewPrioritySort').selectOption('missing');
    await page.locator('#reviewResetFilters').click();
    await page.waitForFunction(()=>document.querySelectorAll('#review .review-queue-item').length===2);
    assert.equal(await page.locator('#scanReviewSearch').inputValue(),'');
    assert.equal(await page.locator('#reviewPrioritySort').inputValue(),'original');
    assert.equal(await page.locator('#reviewPrioritySummary').textContent(),'Showing 2 of 2 pending books');
    assert(await page.locator('#reviewResetFilters').isDisabled());
    await page.locator('#scanReviewSearch').fill('unknown-cover');
    await page.locator('#scanReviewSearchClear').click();
    await page.waitForFunction(()=>document.querySelectorAll('#review .review-queue-item').length===2);
    const tools=page.locator('#reviewQueueTools'),bulkTools=page.locator('#reviewBulkTools');
    await tools.evaluate(el=>el.open=true);
    await bulkTools.evaluate(el=>el.open=true);
    for(const mode of ['light','dark']){
     await switchTheme(page,mode);
     for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      for(const size of ['standard','xlarge']){
       await page.evaluate(size=>window.LibraryBranding.setTextSize(size),size);
       const geometry=await tools.evaluate(el=>{const r=el.getBoundingClientRect(),controls=[...el.querySelectorAll('input,select,button,summary')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility==='visible').map(x=>{const b=x.getBoundingClientRect();return {id:x.id,height:b.height,left:b.left,right:b.right};});return {left:r.left,right:r.right,controls,overflow:document.documentElement.scrollWidth-innerWidth,bulkOpen:el.querySelector('#reviewBulkTools').open};});
       assert(await page.evaluate(()=>document.getElementById('reviewQueueTools').getBoundingClientRect().top<document.getElementById('batchResults').getBoundingClientRect().top),'V814 review toolbar precedes queue');
       assert(geometry.left>=-2&&geometry.right<=width+2&&geometry.overflow<=3&&geometry.bulkOpen&&geometry.controls.every(c=>c.height>=43&&c.left>=geometry.left-2&&c.right<=geometry.right+2),'V856 review toolbar '+JSON.stringify({engine,mode,width,size,geometry}));
       console.log('V856 REVIEW TOOLS',JSON.stringify({engine,mode,width,size,controls:geometry.controls.length}));
       if(size==='standard'&&(width===390||width===1440)){await tools.scrollIntoViewIfNeeded();await visual(page,'review-tools-'+mode+'-'+width);await auditPage(page,'Review tools '+mode+' '+width);}
      }
     }
    }
    await page.evaluate(()=>window.LibraryBranding.setTextSize('standard'));
    await page.setViewportSize({width:390,height:844});
    await bulkTools.locator('summary').first().click();assert(await page.locator('#reviewSaveCorrected').isHidden());assert(await page.locator('#scanReviewSearch').isVisible());await tools.scrollIntoViewIfNeeded();await visual(page,'review-tools-mobile-collapsed');
    await page.setViewportSize({width:1440,height:900});assert(!(await bulkTools.evaluate(el=>el.open)),'resize must preserve manual collapse');
    await bulkTools.locator('summary').first().click();assert(await page.locator('#reviewSaveCorrected').isVisible());
    await switchTheme(page,'light');
    await page.locator('#review .review-queue-item').first().click();
    for(const mode of ['light','dark']){
     await switchTheme(page,mode);
     for(const width of [320,390,540,768,1440]){
      await page.setViewportSize({width,height:width===320?568:width===768?1024:900});
      if(width<=540){
       const selector=page.locator('#reviewBookSelect');await selector.waitFor({state:'visible'});
       await page.locator('[data-review-step="1"]').click();assert(await page.locator('#review .scan-title-review-card:visible .review-approve-button').isDisabled());
       await page.locator('[data-review-step="-1"]').click();assert(!await page.locator('#review .scan-title-review-card:visible .review-approve-button').isDisabled());
       const card=page.locator('#review .scan-title-review-card:visible');await card.locator('.scan-card-more > summary').click();
       await card.locator('.multi-photo-review > summary').click();
       const geometry=await card.evaluate(el=>{const r=el.getBoundingClientRect(),form=el.querySelector('form').getBoundingClientRect(),fields=[...el.querySelectorAll('input,select,button')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility==='visible').map(x=>{const b=x.getBoundingClientRect();return {left:b.left,right:b.right,height:b.height}});return {left:r.left,right:r.right,width:r.width,formWidth:form.width,fields,viewport:innerWidth};});
       assert(geometry.left>=-2&&geometry.right<=width+2&&geometry.formWidth>=geometry.width-30&&geometry.fields.every(x=>x.left>=geometry.left-2&&x.right<=geometry.right+2),'V83 Review controls overflow '+JSON.stringify(geometry));
       await card.locator('.multi-photo-review > summary').click();await card.locator('.scan-card-more > summary').click();
       console.log('V83 REVIEW COMPONENTS',JSON.stringify({engine,mode,width,formWidth:geometry.formWidth,cardWidth:geometry.width}));
      }
      if(width===390||width===1440){
       // Audit a stable page origin, not an arbitrary viewport slice left by
       // a resize/click. The separate focus test verifies the sticky boundary.
       await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
       await auditPage(page,'admin Review '+mode+' '+width);await reviewContrast(page,'Review '+mode+' '+width);
      }
     }
    }
    await page.setViewportSize({width:1440,height:900});
    // Select a rendered input using the browser's layout rather than CSS :visible.
    const focusEvidence=await page.evaluate(async()=>{const h=document.querySelector('body > header'),input=[...document.querySelectorAll('#review .scan-title-review-card input')].find(el=>el.getClientRects().length&&!el.disabled&&el.type!=='hidden'&&el.type!=='file');if(!input)return null;input.blur();const bottom=h.getBoundingClientRect().bottom;window.scrollBy({top:input.getBoundingClientRect().top-bottom+10,behavior:'instant'});input.focus({preventScroll:true});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const result={top:input.getBoundingClientRect().top,headerBottom:h.getBoundingClientRect().bottom,focused:document.activeElement===input};input.blur();window.scrollTo({top:0,behavior:'instant'});return result;});
    assert(focusEvidence&&focusEvidence.focused&&focusEvidence.top>=focusEvidence.headerBottom+6,'V821 sticky header focus clearance '+JSON.stringify(focusEvidence));
    // Verify the actual signed-in card gradient and foreground for every preset in both modes.
    const availableThemes=await page.evaluate(()=>window.LibraryThemePresets.themes);
    assert.equal(availableThemes.length,17,'V821 existing and new themes registered');
    assert.equal(new Set(availableThemes.map(t=>t[0])).size,availableThemes.length,'V821 unique theme identifiers');
    for(const preset of availableThemes){
     const [id,name,primary,secondary,contrast]=preset;
     assert.equal(await page.evaluate(({primary,secondary,contrast})=>window.LibraryThemePresets.themeId(primary,secondary,contrast),{primary,secondary,contrast}),id,'V821 palette identification');
     await page.evaluate(({primary,secondary,contrast})=>window.LibraryBranding.apply({app_name:'Validation Library',primary_color:primary,secondary_color:secondary,contrast_color:contrast,button_style:'gradient',ui_density:'comfortable',ui_corners:'rounded'}),{primary,secondary,contrast});
     for(const mode of ['light','dark']){
      await switchTheme(page,mode);
      const g=await page.evaluate(()=>{const card=document.querySelector('#accountCard .workspace-account'),root=getComputedStyle(document.documentElement),probe=document.createElement('div');probe.style.backgroundImage=root.getPropertyValue('--brand-gradient');probe.style.color=root.getPropertyValue('--app-on-gradient');document.body.append(probe);const expected=getComputedStyle(probe),gradient=expected.backgroundImage,ink=expected.color,actual=getComputedStyle(card),children=[...card.querySelectorAll('#who,.workspace-account-caption,.member-role-pill,.workspace-account-avatar')].map(x=>getComputedStyle(x).color);probe.remove();return {gradient:actual.backgroundImage===gradient&&gradient!=='none',ink:actual.color===ink&&children.every(c=>c===ink),children};});
      assert(g.gradient&&g.ink,'V852 workspace theme '+JSON.stringify({name,mode,g}));
     }
    }
    // Exercise extreme and representative custom palettes on rendered controls.
    for(const [primary,secondary] of [['#ffffff','#000000'],['#000000','#ffffff'],['#70263d','#a04d65']]){
     await page.evaluate(([a,b])=>window.LibraryBranding.apply({app_name:'Validation Library',primary_color:a,secondary_color:b,contrast_color:b,button_style:'solid',ui_density:'compact',ui_corners:'soft'}),[primary,secondary]);
     for(const mode of ['light','dark']){await switchTheme(page,mode);await reviewContrast(page,'Review '+primary+' '+mode);}
    }
    await page.evaluate(settings=>window.LibraryBranding.apply(settings),settings);await switchTheme(page,'light');
    await page.locator('[data-tab="accountSettings"]:visible').first().click();
    await page.locator('#accountSettings.active').waitFor({state:'visible'});
    assert.equal(await page.locator('#accountSettings [data-settings-view]').count(),5);
    assert.equal(await page.locator('#accountSettings [data-settings-route]').count(),0);
    assert.equal(await page.locator('#accountCard [data-tab="adminDirectory"]').count(),1);
    assert.equal(await page.locator('#accountCard [data-tab="contactSettings"]').count(),1);
    await page.evaluate(()=>window.LibraryBranding.apply({app_name:'Library Manager',primary_color:'#123ba6',secondary_color:'#2979ff',contrast_color:'#eaf2ff',button_style:'gradient',ui_density:'comfortable',ui_corners:'rounded'}));
    for(const mode of ['light','dark']){
     await switchTheme(page,mode);
     const geometry=await page.evaluate(()=>{const tab=document.querySelector('#accountCard [data-tab="accountSettings"]'),label=tab.querySelector('span'),head=document.querySelector('#accountSettings .v83-settings-header'),canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');const rgb=color=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};const lum=a=>a.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);const fg=rgb(getComputedStyle(label).color),bg=rgb(getComputedStyle(tab).backgroundColor),a=lum(fg),b=lum(bg);return {ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),backgroundAlpha:bg[3],labelWidth:label.getBoundingClientRect().width,opacity:getComputedStyle(label).opacity,headerHeight:head.getBoundingClientRect().height,tabHeight:tab.getBoundingClientRect().height};});
     assert(geometry.ratio>=4.5&&geometry.backgroundAlpha===255&&geometry.labelWidth>0&&geometry.opacity==='1'&&geometry.headerHeight>=100&&geometry.headerHeight<=300&&geometry.tabHeight>=44,'V831 sidebar/header '+JSON.stringify({mode,geometry}));
     console.log('V832 SIDEBAR HEADER',JSON.stringify({engine,mode,geometry}));
     const heroes=await page.evaluate(()=>{const root=getComputedStyle(document.documentElement),base=root.getPropertyValue('--app-brand').trim(),ink=root.getPropertyValue('--app-on-brand').trim(),probe=document.createElement('span');document.body.append(probe);const normalized=value=>{probe.style.color=value;return getComputedStyle(probe).color};const expected=normalized(base),expectedInk=normalized(ink);const selectors=['#dashboard .dashboard-hero','#inventory .hero-library','#shelfScan .shelf-page-hero','#review .review-workspace-hero','#scanned .scanned-hero','#lend .circulation-hero','#return .circulation-hero','#history .circulation-hero','#notifications .notification-hero','#contactSettings .public-settings-hero','#adminDirectory .admin-directory-hero','#dailyLog .vl-hero','#attendance .vl-hero','#featuredAdmin .featured-admin-intro','#accountSettings .v83-settings-header'];const result=selectors.map(selector=>{const el=document.querySelector(selector),css=getComputedStyle(el),title=getComputedStyle(el.querySelector('h2'));return {selector,photo:css.backgroundImage.includes('fallback.jpg'),brand:css.backgroundColor===expected,ink:title.color===expectedInk,copy:[...el.querySelectorAll('p')].every(p=>getComputedStyle(p).color===expectedInk)};});probe.remove();return result;});
     assert(heroes.every(hero=>hero.photo&&hero.brand&&hero.ink&&hero.copy),'V832 themed photographic heroes '+JSON.stringify(heroes));
     assert(await page.evaluate(()=>{const main=document.querySelector('#mainContent').getBoundingClientRect();return main.width>=innerWidth-3&&document.documentElement.scrollWidth<=innerWidth+3;}),'V832 fluid workspace');
     console.log('V832 HERO CHECK',JSON.stringify({engine,mode,heroes}));
    }
    await page.evaluate(settings=>window.LibraryBranding.apply(settings),settings);await switchTheme(page,'light');
    await page.locator('#accountSettings [data-settings-view="appearance"]').click();
    await page.locator('#brandForm').waitFor({state:'visible'});
    await page.locator('#appearanceTheme').selectOption('executive-navy');
    assert.equal(await page.locator('#brandPrimary').inputValue(),'#142b52');
    assert.equal(await page.locator('#appearanceCustomColors').isVisible(),false);
    for(const preset of availableThemes){await page.locator('#appearanceTheme').selectOption(preset[0]);assert.equal(await page.locator('#brandPrimary').inputValue(),preset[2]);assert.equal(await page.locator('#brandSecondary').inputValue(),preset[3]);assert.equal(await page.locator('#brandContrast').inputValue(),preset[4]);for(const mode of ['light','dark']){await page.locator('#appearancePreviewTheme').selectOption(mode);const sw=await page.locator('#appearanceThemeSwatches').evaluate(el=>getComputedStyle(el).getPropertyValue('--swatch-secondary').trim());assert.equal(sw,preset[3]);} }
    await page.locator('#appearanceTheme').selectOption('custom');
    assert(await page.locator('#appearanceCustomColors').isVisible());
    for(const mode of ['light','dark']){
     await switchTheme(page,mode);
     await page.locator('#appearancePreviewTheme').selectOption(mode);
     await auditPage(page,'admin Appearance '+mode);
    }
    await switchTheme(page,'light');
    assert.equal(await page.locator('#appearanceTheme option').count(),18);assert.equal(await page.locator('#appearanceThemeGallery,.appearance-theme-tile').count(),0);await page.locator('#appearanceTheme').selectOption('executive-blue');assert.equal(await page.locator('#brandPrimary').inputValue(),'#123ba6');assert.equal(await page.locator('#appearanceTheme').inputValue(),'executive-blue');assert.equal(await page.locator('#appearanceDraftState').textContent(),'Unsaved changes');assert.equal(await page.locator('#appearanceThemeSwatches').evaluate(el=>el.style.getPropertyValue('--swatch-primary')),'#123ba6');
    await page.locator('[data-appearance-device="phone"]').click();assert.equal(await page.locator('.appearance-preview-frame').getAttribute('data-preview-device'),'phone');
    for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});assert(await page.locator('#brandForm').isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3));if(width<=390){const geometry=await page.evaluate(()=>{const panel=document.querySelector('#accountSettings'),field=document.querySelector('#brandAppName'),section=document.querySelector('[data-settings-section=appearance]'),group=document.querySelector('.v83-brand-editor .brand-field-group'),p=panel.getBoundingClientRect(),f=field.getBoundingClientRect();return {left:f.left-p.left,right:p.right-f.right,width:f.width,sectionBorder:getComputedStyle(section).borderLeftWidth,groupBorder:getComputedStyle(group).borderLeftWidth};});assert(geometry.left<=16&&geometry.right<=16&&geometry.sectionBorder==='0px'&&geometry.groupBorder==='0px','V834 Appearance flatten '+JSON.stringify(geometry));console.log('V834 APPEARANCE',JSON.stringify({engine,width,geometry}));}console.log('V83 APPEARANCE',engine,width);}
    await page.setViewportSize({width:390,height:844});
    const textControl=page.locator('#appearanceTextSize');assert(await textControl.isVisible());
    const baseline=await page.evaluate(()=>({root:parseFloat(getComputedStyle(document.documentElement).fontSize),input:parseFloat(getComputedStyle(document.querySelector('#brandAppName')).fontSize),heading:parseFloat(getComputedStyle(document.querySelector('#accountSettings h2')).fontSize)}));
    for(const [size,scale] of [['small',.9],['large',1.125],['xlarge',1.25]]){
      await textControl.selectOption(size);
      const actual=await page.evaluate(()=>({root:parseFloat(getComputedStyle(document.documentElement).fontSize),input:parseFloat(getComputedStyle(document.querySelector('#brandAppName')).fontSize),heading:parseFloat(getComputedStyle(document.querySelector('#accountSettings h2')).fontSize),stored:localStorage.getItem('library_manager_text_size_v1'),overflow:document.documentElement.scrollWidth-innerWidth}));
      assert.equal(actual.stored,size);assert(Math.abs(actual.root-baseline.root*scale)<.2,JSON.stringify(actual));assert(actual.overflow<=3,'font size overflow '+JSON.stringify(actual));if(scale>1)assert(actual.input>baseline.input&&actual.heading>=baseline.heading,'font size did not affect controls '+JSON.stringify(actual));
      console.log('V834 FONT SIZE',JSON.stringify({engine,size,baseline,actual}));
    }
    await textControl.selectOption('standard');
    await page.locator('#accountSettings [data-settings-section="appearance"] [data-settings-back]').click();await page.locator('#accountSettings [data-settings-view="overview"]').click();assert(await page.locator('#settingsProfileEmail').isVisible());assert.equal(await page.locator('#settingsProfileEmail').textContent(),'fixture@example.invalid');
    await page.setViewportSize({width:1440,height:900});
    await page.locator('#accountSettings [data-settings-view="overview"]').click();
    const settingsNav=page.locator('#v813SettingsNavToggle'), workspaceNav=page.locator('#workspaceNavToggle');
    assert(await settingsNav.isVisible(),'desktop navigation setting visible');
    const initialExpanded=await workspaceNav.getAttribute('aria-expanded');
    assert.equal(await settingsNav.getAttribute('aria-expanded'),initialExpanded);
    await settingsNav.click();
    assert.equal(await settingsNav.getAttribute('aria-expanded'),initialExpanded==='true'?'false':'true');
    assert.equal(await settingsNav.getAttribute('aria-expanded'),await workspaceNav.getAttribute('aria-expanded'));
    await settingsNav.click();
    assert.equal(await settingsNav.getAttribute('aria-expanded'),initialExpanded);
    await page.setViewportSize({width:390,height:844});
    await page.locator('#v813SettingsNavRow').waitFor({state:'hidden'});
    await page.setViewportSize({width:1440,height:900});
    await settingsNav.waitFor({state:'visible'});
    assert.equal(await settingsNav.getAttribute('aria-expanded'),initialExpanded);
    await page.locator('[data-tab="inventory"]:visible').first().click();
    await page.locator('#inventory.active').waitFor({state:'visible'});
    const titleCell=page.locator('#bookTable td[data-label="Title"] .v814-cell-value').first();await titleCell.waitFor({state:'visible'});assert.equal(await titleCell.textContent(),'Validation Copy');
    await titleCell.click();const titleEditor=page.locator('#bookTable input[data-inventory-edit="title"]').first();await titleEditor.waitFor({state:'visible'});assert.equal(await titleEditor.inputValue(),'Validation Copy');await page.keyboard.press('Escape');await titleCell.waitFor({state:'visible'});
    await auditPage(page,'admin Inventory light');
    await switchTheme(page,'dark');await auditPage(page,'admin Inventory dark');await switchTheme(page,'light');
    await page.locator('[data-tab="lend"]:visible').first().click();
    await page.locator('#lend.active').waitFor({state:'visible'});
   }
   {
    await page.locator('#lendBookSelect option[value="fixture-copy"]').waitFor({state:'attached'});
    await page.locator('#lendBookSelect').selectOption('fixture-copy');
    await page.locator('#borrowerName').fill('Synthetic borrower');
    assert((await page.locator('#dateBorrowed').inputValue()).length===10,'default borrowed date');
    assert((await page.locator('#dueDate').inputValue()).length===10,'default due date');
    if(await page.locator('[data-circulation-next="lend"]').isVisible())await page.locator('[data-circulation-next="lend"]').click();await page.locator('#confirmLend').click();
    await page.waitForFunction(()=>window.__fixtureCalls.some(c=>c.name==='library_lend_copy_atomic'),{},{timeout:10000}).catch(async error=>{throw Error(error.message+' — '+await page.locator('#status').textContent())});
    await page.locator('#status').filter({hasText:'Loan recorded.'}).waitFor({state:'attached'});assert(await page.locator('#lendV813Receipt').isVisible());assert(!(await page.locator('#toast').isVisible())||await page.locator('#toast').textContent()!=='Loan recorded.','V817 lending receipt not duplicated');
    await page.locator('[data-tab="return"]:visible').first().click();
    await page.locator('#return.active').waitFor({state:'visible'});
    await page.locator('#returnBookSelect').selectOption('fixture-copy');
    assert((await page.locator('#returnDate').inputValue()).length===10,'default return date');
    if(await page.locator('[data-circulation-next="return"]').isVisible())await page.locator('[data-circulation-next="return"]').click();await page.locator('#confirmReturn').click();
    await page.waitForFunction(()=>window.__fixtureCalls.some(c=>c.name==='library_return_copy_atomic'),{},{timeout:10000}).catch(async error=>{throw Error(error.message+' — '+await page.locator('#status').textContent())});
    await page.locator('#status').filter({hasText:'Return recorded.'}).waitFor({state:'attached'});assert(await page.locator('#returnV813Receipt').isVisible());assert(!(await page.locator('#toast').isVisible())||await page.locator('#toast').textContent()!=='Return recorded.','V817 return receipt not duplicated');
    await auditPage(page,role+' Return light');
    await switchTheme(page,'dark');await auditPage(page,role+' Return dark');await switchTheme(page,'light');
   }
   for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert(overflow<=3,role+' workspace overflows at '+width+': '+overflow);
   }
   // V8.2: exercise every authorized workspace destination at representative phone, tablet, laptop and ultrawide sizes.
   // Navigation must continue when the browser temporarily refuses history writes.
   await page.evaluate(()=>{window.__historyReplaceOriginal=history.replaceState;history.replaceState=()=>{throw new DOMException('History rate limit','SecurityError')}});
   await page.locator('[data-tab="lend"]').first().evaluate(el=>el.click());await page.locator('#lend.active').waitFor({state:'visible'});
   await page.evaluate(()=>{history.replaceState=window.__historyReplaceOriginal;delete window.__historyReplaceOriginal});
   const responsiveWidths=[{width:320,height:568},{width:360,height:800},{width:390,height:844},{width:412,height:915},{width:768,height:1024},{width:896,height:414},{width:1024,height:768},{width:1440,height:900},{width:1920,height:1080},{width:2560,height:1440}];
   const destinations=await page.locator('[data-tab]').evaluateAll(nodes=>[...new Set(nodes.filter(n=>!n.hidden).map(n=>n.dataset.tab))]);
   await page.evaluate(()=>window.LibraryBranding.apply({app_name:'Library Manager',primary_color:'#123ba6',secondary_color:'#2979ff',contrast_color:'#eaf2ff',button_style:'gradient',ui_density:'comfortable',ui_corners:'rounded'}));
   for(const viewport of responsiveWidths){
    await page.setViewportSize(viewport);
    await page.waitForFunction(desktop=>!!document.querySelector('#workspaceQuickTools').closest('header')===desktop,viewport.width>=1024);
    const tools=await page.evaluate(()=>{const bar=document.querySelector('#workspaceQuickTools'),r=bar.getBoundingClientRect();return {width:r.width,left:r.left,right:r.right,position:getComputedStyle(bar).position,buttons:[...bar.querySelectorAll('button:not([hidden])')].map(el=>{const b=el.getBoundingClientRect();return {height:b.height,left:b.left,right:b.right,position:getComputedStyle(el).position}}),floating:['bookGuideFab','memberReservationsOpen'].every(id=>getComputedStyle(document.getElementById(id)).display==='none')};});
    assert(tools.width>0&&tools.left>=-1&&tools.right<=viewport.width+2&&tools.position==='static'&&tools.floating&&tools.buttons.length===2&&tools.buttons.every(b=>b.height>=43&&b.left>=tools.left-1&&b.right<=tools.right+1&&b.position==='static'),'V854 dock '+JSON.stringify({role,viewport,tools}));
    console.log('V854 DOCK',JSON.stringify({engine,role,viewport,tools}));
    const shell=await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});const h=document.querySelector('header').getBoundingClientRect(),main=document.querySelector('#mainContent').getBoundingClientRect(),root=document.documentElement;return {headerHeight:h.height,gap:main.top-h.bottom,scrollbar:getComputedStyle(root).scrollbarWidth,overflow:root.scrollWidth-innerWidth};});
    assert(shell.scrollbar==='none'&&shell.overflow<=3,'V86 scrollbar '+JSON.stringify(shell));if(viewport.width>=1024)assert(shell.headerHeight<=120&&shell.gap>=-2&&shell.gap<=24,'V86 desktop shell '+JSON.stringify({viewport,shell}));
    for(const destination of destinations){
     // Avoid exceeding WebKit's session-history mutation limit during synthetic rapid routing.
     if(engine==='webkit')await page.waitForTimeout(400);
     const control=page.locator('[data-tab="'+destination+'"]').first();
     await control.evaluate(el=>el.click());await page.locator('#'+destination+'.active').waitFor({state:'visible',timeout:10000}).catch(async error=>{throw Error(error.message+' '+JSON.stringify(await page.evaluate(()=>({hash:location.hash,active:[...document.querySelectorAll('.panel.active')].map(p=>p.id),role:document.body.dataset.role}))))});
     if(viewport.width===390||viewport.width===1440){const unique=await page.evaluate(destination=>{const n=window.LibraryNotifications,t=document.getElementById('toast'),s=document.getElementById('status');n.clear();n.show('V817 '+destination,'ok');const child=t.firstChild;n.show('V817 '+destination,'ok');const ok=document.querySelectorAll('#toast:not([hidden])').length===1&&t.firstChild===child&&getComputedStyle(s).display==='none';n.clear();return ok;},destination);assert(unique,'V817 one notification on '+destination);}
     if(viewport.width===390||viewport.width===1440){const disclosures=await page.evaluate(destination=>[...document.getElementById(destination).querySelectorAll('details > summary')].filter(el=>el.getClientRects().length).map(el=>{const icons=el.querySelectorAll(':scope > .lm-disclosure-icon'),icon=icons[0],legacy=[...el.querySelectorAll(':scope > .lm-disclosure-legacy')].every(n=>getComputedStyle(n).display==='none');const iconOnly=el.parentElement.id==='dashboardPersonalize',primary=el.querySelector(':scope > .app-icon');return {label:el.textContent.trim().slice(0,60),count:icons.length,visible:!!icon?.getClientRects().length,legacy,iconOnly,primaryVisible:!!primary?.getClientRects().length,accessible:!!el.getAttribute('aria-label')};}),destination);assert(disclosures.every(x=>x.count===1&&x.legacy&&(x.iconOnly?!x.visible&&x.primaryVisible&&x.accessible:x.visible)),'V818 unified disclosure '+JSON.stringify({destination,disclosures}));}
     if(destination==='dashboard'){const order=await page.evaluate(()=>{const panel=document.getElementById('dashboard'),hero=panel.querySelector('.dashboard-hero'),h=hero.getBoundingClientRect(),toolbar=panel.querySelector('.overview-stats-header').getBoundingClientRect(),metrics=panel.querySelector('.dashboard-metrics').getBoundingClientRect();return {first:panel.firstElementChild===hero,heroBottom:h.bottom,toolbarTop:toolbar.top,metricsTop:metrics.top,heroHeight:h.height};});assert(order.first&&order.heroHeight>0&&order.heroBottom<=order.toolbarTop+1&&order.heroBottom<=order.metricsTop+1,'Overview hero must precede toolbar and metrics '+JSON.stringify({viewport,order}));}
     if(viewport.width===390||viewport.width===1440){await page.evaluate(()=>window.scrollTo(0,0));await visual(page,role+'-v813-'+destination+'-'+viewport.width)}
     if(viewport.width<=412){
      const hero=await page.evaluate(({destination})=>{const el=document.getElementById(destination).querySelector("#dashboard .dashboard-hero,#collectionOverview .dashboard-hero,#inventory .hero-library,#shelfScan .shelf-page-hero,#review .review-workspace-hero,#scanned .scanned-hero,#lend .circulation-hero,#return .circulation-hero,#history .circulation-hero,#notifications .notification-hero,#contactSettings .public-settings-hero,#adminDirectory .admin-directory-hero,#dailyLog .vl-hero,#attendance .vl-hero,#featuredAdmin .featured-admin-intro,#accountSettings .v83-settings-header");if(!el||!el.getBoundingClientRect().width)return null;const r=el.getBoundingClientRect(),css=getComputedStyle(el);const copy=el.querySelector('.lm-hero-content'),actions=el.querySelector('.lm-hero-actions');const controls=[...el.querySelectorAll('button,a')].filter(e=>e.getBoundingClientRect().width>0).map(e=>{const b=e.getBoundingClientRect();return {label:e.textContent.trim(),height:b.height,width:b.width,inside:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1}});return {height:r.height,width:r.width,photo:css.backgroundImage.includes('fallback.jpg'),paddingTop:parseFloat(css.paddingTop),component:el.classList.contains('lm-workspace-hero'),copyBackground:copy?getComputedStyle(copy).backgroundColor:null,copyPadding:copy?parseFloat(getComputedStyle(copy).paddingLeft):0,actionDirection:actions?getComputedStyle(actions).flexDirection:null,controls};},{destination});
      if(hero){assert(hero.component&&hero.photo&&hero.paddingTop>=70&&hero.height<=420&&hero.copyPadding===0&&(!hero.copyBackground||hero.copyBackground==='rgba(0, 0, 0, 0)')&&(!hero.actionDirection||hero.actionDirection==='row'),role+' mobile hero '+destination+' '+JSON.stringify(hero));assert(hero.controls.every(c=>c.inside&&c.height>=43&&c.height<=72),role+' stretched hero controls '+destination+' '+JSON.stringify(hero));console.log('V835 HERO GEOMETRY',JSON.stringify({engine,role,viewport,destination,hero}));}
     }
     if(destination==='shelfScan'&&viewport.width>=1024){const scan=await page.evaluate(()=>{const grid=document.querySelector('.scan-auto-picker'),cards=[...grid.querySelectorAll('.premium-upload-choice')].filter(el=>el.getClientRects().length).map(el=>{const b=el.getBoundingClientRect();return {width:b.width,height:b.height,top:b.top,border:getComputedStyle(el).borderLeftWidth};});return {cards,gridWidth:grid.getBoundingClientRect().width,gap:parseFloat(getComputedStyle(grid).columnGap)};});assert(scan.cards.length===3&&scan.cards.every(c=>c.height>=44&&c.height<=140&&c.border==='1px'&&Math.abs(c.width-scan.cards[0].width)<=2&& (scan.gridWidth<=780||Math.abs(c.top-scan.cards[0].top)<=2)),'V86 scan upload layout '+JSON.stringify({viewport,scan}));console.log('V86 SCAN',JSON.stringify({engine,viewport,scan}));const rhythm=await page.evaluate(()=>{const panel=document.getElementById('shelfScan'),parts=['.shelf-page-hero','.inventory-secondary-section','.scanned-review-section'].map(sel=>panel.querySelector(sel).getBoundingClientRect()),gap=parseFloat(getComputedStyle(panel).rowGap);return {gap,actual:[parts[1].top-parts[0].bottom,parts[2].top-parts[1].bottom]};});assert(Number.isFinite(rhythm.gap)&&rhythm.gap>=8&&rhythm.gap<=20&&rhythm.actual.every(v=>Math.abs(v-rhythm.gap)<=2),'V861 section rhythm '+JSON.stringify({viewport,rhythm}));console.log('V861 SCAN RHYTHM',JSON.stringify({engine,viewport,rhythm}));if(viewport.width===1440){await page.evaluate(()=>{window.scrollTo(0,0);for(const el of document.querySelectorAll('#accountCard,#accountCard .auth-content,#accountCard .workspace-nav'))el.scrollTop=0;});await visual(page,'scan-desktop-rhythm');}}
     const layout=await page.evaluate(({destination})=>{const el=document.getElementById(destination),r=el.getBoundingClientRect(),root=document.documentElement;return {document:root.scrollWidth-innerWidth,panel:r.right-innerWidth,left:r.left,width:r.width,viewport:innerWidth};},{destination});
     assert(layout.document<=3&&layout.panel<=3&&layout.left>=-3&&layout.width>0,role+' '+destination+' '+JSON.stringify({viewport,layout}));
    }
    console.log('V82 WORKSPACE LAYOUT',JSON.stringify({role,viewport,destinations}));
   }
   if(role==='admin'){
    await page.setViewportSize({width:360,height:800});
    for(const size of ['small','standard','large','xlarge']){
     await page.evaluate(size=>window.LibraryBranding.setTextSize(size),size);
     for(const destination of ['inventory','shelfScan']){
      if(engine==='webkit')await page.waitForTimeout(400);
      await page.locator('[data-tab="'+destination+'"]').first().evaluate(el=>el.click());
      const result=await page.locator('#'+destination+' .lm-workspace-hero').evaluate(el=>{const r=el.getBoundingClientRect(),copy=el.querySelector('.lm-hero-content'),actions=el.querySelector('.lm-hero-actions');return {height:r.height,background:getComputedStyle(copy).backgroundColor,direction:getComputedStyle(actions).flexDirection,actions:[...actions.querySelectorAll('button,a')].filter(b=>b.getBoundingClientRect().width>0).map(b=>({height:b.getBoundingClientRect().height,basis:getComputedStyle(b).flexBasis})),overflow:document.documentElement.scrollWidth-innerWidth}});
      assert(result.background==='rgba(0, 0, 0, 0)'&&result.direction==='row'&&result.actions.every(a=>a.height>=43&&a.height<=72&&a.basis==='auto')&&result.overflow<=3,'V835 phone font size '+JSON.stringify({size,destination,result}));console.log('V835 PHONE',JSON.stringify({engine,size,destination,result}));
     }
    }
    await page.evaluate(()=>window.LibraryBranding.setTextSize('standard'));
    await page.evaluate(settings=>window.LibraryBranding.apply(settings),settings);
    await page.setViewportSize({width:390,height:844});await page.locator('[data-tab="inventory"]').first().evaluate(el=>el.click());
    await page.locator('#viewAuto').click();await page.waitForFunction(()=>document.getElementById('inventoryCatalog').dataset.inventoryView==='grid');
    assert(await page.locator('#bookTable .book-card').count()>0,'mobile Auto displays cards');
    await page.setViewportSize({width:1440,height:900});await page.waitForFunction(()=>document.getElementById('inventoryCatalog').dataset.inventoryView==='table');assert(await page.locator('#bookTable table').count()>0,'desktop Auto displays table');
    const gridCell=page.locator('#bookTable td[data-label="Title"] .v814-cell-value').first();await gridCell.waitFor({state:'visible'});await gridCell.click();const edit=page.locator('#bookTable input[data-inventory-edit="title"]').first();await edit.waitFor({state:'visible'});assert.equal(await edit.inputValue(),'Validation Copy');await page.keyboard.press('Escape');await gridCell.waitFor({state:'visible'});
    const handle=page.locator('#bookTable th[data-label="Title"] .v813-column-resize');await handle.waitFor({state:'visible'});const handleStyle=await handle.evaluate(el=>({width:el.getBoundingClientRect().width,bg:getComputedStyle(el).backgroundImage,radius:getComputedStyle(el).borderRadius}));assert(handleStyle.width>=24&&handleStyle.width<=25&&handleStyle.bg==='none'&&handleStyle.radius==='0px','V814 resize handle '+JSON.stringify(handleStyle));
    await page.locator('#bookTable').scrollIntoViewIfNeeded();await visual(page,'v814-inventory-table-desktop');
    await page.locator('#viewTable').click();await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>!Array.from(document.querySelectorAll('#bookTable .v813-column-resize')).some(el=>el.getClientRects().length));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),'V814 forced mobile table containment');
    await page.locator('#bookTable').scrollIntoViewIfNeeded();await visual(page,'v814-inventory-table-mobile');
    await page.setViewportSize({width:1440,height:900});
    await page.locator('#viewGrid').click();await page.setViewportSize({width:320,height:568});assert.equal(await page.locator('#inventoryCatalog').getAttribute('data-inventory-view'),'grid');
    await page.setViewportSize({width:960,height:720});await page.locator('#mobileMenuToggle').click();assert(await page.locator('#mobileNavSheet').isVisible(),'tablet navigation sheet');await page.locator('#mobileMenuClose').click();
    await page.locator('[data-tab="shelfScan"]').first().evaluate(el=>el.click());assert(await page.locator('#takeCoverPhoto').isVisible());assert.equal(await page.locator('#inventoryCamera').getAttribute('capture'),'environment');
    await page.setViewportSize({width:1024,height:768});assert(await page.locator('#takeCoverPhoto').isHidden());
    await page.setViewportSize({width:960,height:720});assert(await page.locator('#takeCoverPhoto').isVisible());
    await page.locator('#viewAuto').evaluate(el=>el.click());
   }
   await page.setViewportSize({width:390,height:844});
   for(const [width,height] of [[320,568],[390,844],[960,720]]){
    await page.setViewportSize({width,height});await page.locator('#mobileMenuToggle').click();const sheet=page.locator('#mobileNavSheet');await sheet.waitFor({state:'visible'});
    assert.equal(await sheet.locator('#mobileNavTitle').textContent(),'Menu');
    const g=await sheet.evaluate(el=>{const r=el.getBoundingClientRect(),scroll=el.querySelector('#v816MobileMenuScroll'),header=el.querySelector('.mobile-sheet-top'),footer=el.querySelector('.v816-menu-account');const buttons=[...el.querySelectorAll('button,a')].filter(b=>b.getClientRects().length);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,scrollHeight:scroll.scrollHeight,clientHeight:scroll.clientHeight,headerTop:header.getBoundingClientRect().top,footerBottom:footer.getBoundingClientRect().bottom,taps:buttons.map(b=>b.getBoundingClientRect().height),cols:getComputedStyle(el.querySelector('.v816-menu-group .mobile-sheet-links')).gridTemplateColumns,locked:document.documentElement.classList.contains('v816-menu-lock'),inert:document.getElementById('mainContent').inert,duplicates:buttons.filter(b=>b.dataset.mobileTab&&[...document.querySelectorAll('.bottomnav [data-gotab]')].some(n=>n.dataset.gotab===b.dataset.mobileTab&&n.getClientRects().length)).length}});
    assert(g.left>=-1&&g.right<=width+1&&g.top>=0&&g.bottom<=height+1&&g.footerBottom<=height+1&&g.taps.every(h=>h>=43)&&g.locked&&g.inert&&g.duplicates===0,'V816 mobile menu geometry '+JSON.stringify({width,height,g}));
    assert(await sheet.locator('#mobileMemberSignOut').isVisible(),'sign out accessible for both roles');
    if(role==='admin'){assert(await sheet.locator('[data-mobile-tab="collectionOverview"]').isVisible());assert.equal(await sheet.locator('[data-mobile-tab="inventory"]').count(),0);assert.equal(g.cols.trim().split(/\s+/).length,1);await sheet.locator('#v816MobileMenuScroll').evaluate(el=>el.scrollTop=el.scrollHeight);assert.equal(await sheet.locator('.mobile-sheet-top').evaluate(el=>el.getBoundingClientRect().top),g.headerTop);await sheet.locator('#v816MobileMenuScroll').evaluate(el=>el.scrollTop=0);}
    else assert(await sheet.locator('[data-mobile-tab="collectionOverview"]').isHidden());
    if(width===390){await auditPage(page,role+' V816 mobile menu');await visual(page,role+'-v816-mobile-menu');}
    await page.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});assert(await page.evaluate(()=>!document.documentElement.classList.contains('v816-menu-lock')&&!document.getElementById('mainContent').inert));
    assert(await page.locator('#mobileMenuToggle').evaluate(el=>document.activeElement===el),'menu restores focus');
   }
   await page.setViewportSize({width:390,height:844});
   if(role==='admin'){await page.locator('#mobileMenuToggle').click();await page.locator('#mobileNavSheet [data-mobile-tab="collectionOverview"]').click();await page.locator('#collectionOverview.active').waitFor({state:'visible'});assert(await page.locator('#mobileNavSheet').isHidden());assert(await page.locator('#mobileMenuToggle').evaluate(el=>el.classList.contains('active')));
    await page.locator('#mobileMenuToggle').click();await page.locator('#mobileAccountJump').click();await page.locator('#accountSettings.active').waitFor({state:'visible'});
    assert(await page.locator('#mobileNavSheet').isHidden(),'account settings closes shared drawer');assert(await page.evaluate(()=>!document.documentElement.classList.contains('v816-menu-lock')&&!document.getElementById('mainContent').inert&&!document.querySelector('.bottomnav').inert),'account settings restores scroll and interactive content');
    for(const mode of ['light','dark']){await switchTheme(page,mode);await page.locator('#mobileMenuToggle').click();const link=page.locator('#mobileAccountJump');assert.equal(await link.getAttribute('aria-current'),'page');const colors=await link.evaluate(el=>{const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');const rgb=color=>{x.clearRect(0,0,1,1);x.fillStyle=color;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data]};const lum=a=>a.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);const fg=rgb(getComputedStyle(el.querySelector('span')).color),bg=rgb(getComputedStyle(el).backgroundColor),a=lum(fg),b=lum(bg);return {ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),fg,bg};});assert(colors.bg[3]===255&&colors.ratio>=4.5,'mobile current page contrast '+JSON.stringify({mode,colors}));await page.keyboard.press('Escape');}
    await switchTheme(page,'light');
   }
   await page.locator('#mobileMenuToggle').click();await page.locator('#mobilequickAssistant').click();assert(await page.locator('#mobileNavSheet').isHidden());await page.locator('#bookGuidePanel').waitFor({state:'visible'});await page.locator('#bookGuideClose').click();
   await fab.click();const assistant=page.locator('#bookGuidePanel');await assistant.waitFor({state:'visible'});assert(await page.locator('#bookGuideTitle').textContent().then(x=>x.includes('Library Intelligence')));assert(await page.locator('#bookGuidePrompts [data-prompt]').count()<=4);assert(await page.locator('#bookGuideStop').isHidden());
   assert.equal(await page.locator('#bookGuideMenu').getAttribute('aria-expanded'),'false','mobile launch opens conversation, not history');
   assert.equal(await page.locator('#bookGuideSidebar').getAttribute('aria-hidden'),'true');
   for(const width of [320,390,412]){
    await page.setViewportSize({width,height:844});
    for(const size of ['standard','xlarge']){
     await page.evaluate(size=>window.LibraryBranding.setTextSize(size),size);
     const g=await assistant.evaluate(el=>{const title=el.querySelector('#bookGuideTitle'),provider=el.querySelector('#bookGuideProvider'),wrap=el.querySelector('.book-guide-title-wrap'),head=el.querySelector('.book-guide-head');const b=wrap.getBoundingClientRect();return {width:b.width,titleFits:title.scrollWidth<=title.clientWidth+1,subtitleFits:provider.scrollWidth<=provider.clientWidth+1,buttons:[...head.querySelectorAll('button')].map(btn=>{const r=btn.getBoundingClientRect();return {width:r.width,height:r.height}})};});
     assert(g.width>0&&g.titleFits&&g.subtitleFits&&g.buttons.every(b=>b.width>=43&&b.height>=43),'V855 assistant header '+JSON.stringify({engine,role,width,size,g}));console.log('V855 ASSISTANT HEADER',JSON.stringify({engine,role,width,size,g}));
    }
   }
   await page.evaluate(()=>window.LibraryBranding.setTextSize('standard'));
   await page.setViewportSize({width:390,height:844});
   await visual(page,role+'-mobile-assistant');
   await page.locator('#bookGuideMenu').click();assert.equal(await page.locator('#bookGuideMenu').getAttribute('aria-expanded'),'true');await page.locator('#bookGuideSidebar .book-guide-sidebar-head strong').waitFor({state:'visible'});await page.locator('#bookGuideSettings > summary').waitFor({state:'visible'});const drawer=await page.locator('#bookGuideSidebar').evaluate(el=>{const r=el.getBoundingClientRect();return {visible:getComputedStyle(el).visibility,display:getComputedStyle(el).display,width:r.width,labels:[...el.querySelectorAll('.book-guide-sidebar-head strong,.book-guide-sidebar-scroll h3,.book-guide-options-copy strong,#bookGuideSideNew')].map(x=>({text:x.textContent.trim(),width:x.getBoundingClientRect().width,height:x.getBoundingClientRect().height,visible:getComputedStyle(x).visibility,opacity:getComputedStyle(x).opacity}))};});assert(drawer.visible==='visible'&&drawer.display==='flex'&&drawer.width>0&&drawer.labels.every(x=>x.text&&x.width>0&&x.height>0&&x.visible==='visible'&&x.opacity!=='0'),'V861 history visibility '+JSON.stringify(drawer));await visual(page,role+'-mobile-history');
   await page.locator('#bookGuideClose').click();await fab.click();await assistant.waitFor({state:'visible'});assert.equal(await page.locator('#bookGuideSidebar').getAttribute('aria-hidden'),'true','mobile reopens with chat visible');
   const small=await assistant.boundingBox();assert(small&&small.width>=388&&small.height>=830,'mobile assistant fills screen');assert.equal(await assistant.getAttribute('aria-modal'),'true');
   await page.setViewportSize({width:896,height:414});const landscape=await assistant.boundingBox();assert(landscape&&landscape.height<=420&&landscape.height>200,'landscape assistant fits viewport');
   await page.locator('#bookGuideClose').click();await page.setViewportSize({width:1440,height:900});
   console.log('V82 INTERACTIONS',JSON.stringify({role,autoInventory:role==='admin',tabletNavigation:role==='admin',mobileAssistant:true,landscapeAssistant:true}));
   assert.deepEqual(errors,[],role+' workspace errors');
   console.log('Authenticated fixture passed:',role);
   await context.close();
  }
  console.log('Browser theme, responsive overflow, role access, circulation and connection recovery checks passed.');
  assert.equal(accessibilityFailures.length,0,JSON.stringify(accessibilityFailures));
 }finally{try{if(browser)await browser.close();}finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));}}
}
module.exports={mockSupabase,settings};
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});
