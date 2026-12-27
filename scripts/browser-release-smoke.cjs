'use strict';
// Browser-level smoke checks against the actual generated distribution. No production
// database or external service is contacted; all Supabase responses are synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const settings={app_name:'Validation Library',primary_color:'#6246a5',secondary_color:'#9c79d6',contrast_color:'#ece0ff',button_style:'solid',logo_url:null,ui_density:'compact',ui_corners:'soft'};
const pick={title:'Validation Book',authors:'Test Author',isbn:'',description:'Synthetic catalogue entry.',why_selected:'Test fixture only.',selection_source:'manual',week_start:'2026-12-21',shelf:'A1'};
const mockSupabase='('+function(settings,pick){
 function query(table){
  const single=()=>Promise.resolve({data:table==='library_app_settings'?settings:null,error:null});
  const empty=()=>Promise.resolve({data:[],error:null});
  let p;
  p=new Proxy({maybeSingle:single,single,then:(resolve,reject)=>empty().then(resolve,reject)},{get(target,key){return key in target?target[key]:()=>p}});
  return p;
 }
 function client(){
  return {auth:{getSession:async()=>({data:{session:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
    from:query,rpc:async name=>({data:name.includes('spotlight')||name==='library_public_featured_book'?[pick]:[],error:null}),
    channel:()=>{const channel={on:()=>channel,subscribe:()=>channel,unsubscribe:()=>Promise.resolve()};return channel;},removeChannel:async()=>{}};
 }
 window.supabase={createClient:client};
}.toString()+')('+JSON.stringify(settings)+','+JSON.stringify(pick)+');';
async function run(){
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname.startsWith('/api/')){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'fixture'}));return;}
  const file=path.resolve(dist,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  for(const mode of ['light','dark']){
   const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900},colorScheme:mode});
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
    for(const width of [320,360,390,768,1440]){
     await page.setViewportSize({width,height:900});
     const result=await page.evaluate(()=>{
      const root=document.documentElement,hero=document.querySelector('.auth-showcase,.guide-hero,.spotlight-intro');
      const header=document.querySelector('header'),r=header.getBoundingClientRect();
      return {overflow:root.scrollWidth-innerWidth,theme:root.dataset.theme,primary:root.style.getPropertyValue('--color-primary'),density:root.dataset.uiDensity,corners:root.dataset.uiCorners,headerWidth:r.width,bodyWidth:document.body.getBoundingClientRect().width,heroVisible:hero?hero.getBoundingClientRect().width>0:false};
     });
     assert.equal(result.theme,mode,pageName);assert.equal(result.primary,settings.primary_color);assert.equal(result.corners,'soft');
     assert(result.headerWidth>0,pageName+' header not visible');
     assert(result.overflow<=3,JSON.stringify({pageName,width,mode,...result}));
     console.log('Browser layout passed',pageName,mode,width);
    }
    assert.deepEqual(errors,[],pageName+' JavaScript errors');
    await page.close();
   }
   const offlinePage=await context.newPage();
   await offlinePage.goto(origin+'/',{waitUntil:'load'});
   await context.setOffline(true);
   await offlinePage.locator('#lm-connection-dialog[open]').waitFor({state:'visible'});
   assert.match(await offlinePage.locator('#lm-connection-title').textContent(),/No internet connection/i);
   await context.setOffline(false);
   await offlinePage.locator('#lm-connection-dialog').waitFor({state:'hidden'});
   await context.close();
  }
  console.log('Browser theme, responsive overflow and connection recovery checks passed.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
