'use strict';
// Exercise actual service worker registration, CacheStorage, controller changes,
// navigation reload and private network bypass, not mocked ServiceWorker objects.
// The isolated server serves the production worker with only fixture assets and
// no external CDN calls. Each engine uses a touch/mobile-size browser context.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
async function validateWorker(browser,engine,dist){
 const versions=['a'.repeat(32),'b'.repeat(32)];let release=versions[0],loads=0,privateReads=0;
 const source=fs.readFileSync(path.join(dist,'sw.js'),'utf8'),built=JSON.parse(fs.readFileSync(path.join(dist,'release.json'),'utf8')).release;
 const updater=fs.readFileSync(path.join(dist,'assets/pwa-install.js'));
 const cacheFor=v=>'lm-app-shell-worker-fixture-'+v;
 const worker=()=>source.replace(built,release).replace(/lm-app-shell-[a-zA-Z0-9-]+/g,cacheFor(release)).replace(/const LOCAL=\[[\s\S]*?\];/,'const LOCAL='+JSON.stringify(['/assets/release-probe.js?v='+release,'/assets/pwa-install.js?v='+release])+';').replace(/const EXTERNAL=\[[\s\S]*?\];/,'const EXTERNAL=[];');
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  const send=(type,body,headers={})=>{res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache',...headers});res.end(body)};
  if(u.pathname==='/sw.js')return send('text/javascript',worker(),{'Service-Worker-Allowed':'/','Cache-Control':'no-store'});
  if(u.pathname==='/release.json')return send('application/json',JSON.stringify({release,assetVersion:release}),{'Cache-Control':'no-store'});
  if(u.pathname==='/assets/pwa-install.js')return send('text/javascript',updater);
  if(u.pathname==='/assets/release-probe.js')return send('text/javascript','window.probeRelease='+JSON.stringify(u.searchParams.get('v'))+';');
  if(u.pathname==='/api/private-fixture')return send('application/json',JSON.stringify({read:++privateReads}),{'Cache-Control':'private, no-store'});
  if(u.pathname==='/'){loads++;return send('text/html','<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="lm-release" content="'+release+'"><title>Worker fixture</title><body><script>window.fixtureBusy=true;window.LibraryUpdateCanReload=()=>!window.fixtureBusy;</script><script src="/assets/release-probe.js?v='+release+'"></script><script src="/assets/pwa-install.js?v='+release+'"></script></body>')}
  res.writeHead(404);res.end();
 });
 server.on('clientError',(_error,socket)=>{socket.on('error',()=>{});socket.destroy();});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let context;
 // Playwright evaluate has no intrinsic deadline. Fail a hung fixture with a
 // named phase rather than exhausting the entire CI job. No assertions bypassed.
 function bounded(label,fn,ms=35000){let timer;return Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Worker fixture timeout: '+label)),ms);})]).finally(()=>clearTimeout(timer));}
 try{
  context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,...(engine==='firefox'?{}:{isMobile:true}),serviceWorkers:'allow'});
  const page=await bounded('new page',()=>context.newPage());await bounded('bring to front',()=>page.bringToFront());
  await page.goto('http://127.0.0.1:'+server.address().port+'/#fixture',{timeout:30000});
  console.log('WORKER FIXTURE NAVIGATED',engine);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000});
  const queryWorker=()=>bounded('controller release probe',()=>page.evaluate(async()=>{const r=await fetch('/__lm_worker_release',{cache:'no-store',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('No response from controlling worker');return (await r.json()).release;}));
  assert.equal(await queryWorker(),versions[0]);console.log('WORKER FIXTURE INITIAL CONTROLLER',engine);
  await page.evaluate(()=>sessionStorage.setItem('fixture-session','preserved'));
  assert.equal(await page.evaluate(()=>window.probeRelease),versions[0]);
  release=versions[1];
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.locator('#lm-update-notice').waitFor({state:'visible',timeout:30000});
  // Worker must have switched even though the busy tab is not yet reloaded.
  await page.waitForFunction(async expected=>{try{const r=await fetch('/__lm_worker_release',{cache:'no-store',signal:AbortSignal.timeout(5000)});return r.ok&&(await r.json()).release===expected}catch{return false}},versions[1],{timeout:30000,polling:500});
  console.log('WORKER FIXTURE UPDATED CONTROLLER',engine);assert.equal(loads,1);assert(await page.locator('#lm-update-notice button').isDisabled());
  await page.evaluate(()=>{window.fixtureBusy=false;window.dispatchEvent(new Event('focus'))});
  try{await page.waitForFunction(expected=>document.querySelector('meta[name="lm-release"]')?.content===expected&&window.probeRelease===expected,versions[1],{timeout:30000,polling:250});}catch(error){console.error('WORKER RELOAD DIAGNOSTIC',engine,loads,await page.evaluate(()=>({visibility:document.visibilityState,online:navigator.onLine,release:document.querySelector('meta[name="lm-release"]')?.content,probe:window.probeRelease,busy:window.fixtureBusy,notice:document.querySelector('#lm-update-notice')?.textContent,buttonDisabled:document.querySelector('#lm-update-notice button')?.disabled,attempt:sessionStorage.getItem('lm-reload-attempt')})));throw error;}
  assert.equal(loads,2);assert.equal(await queryWorker(),versions[1]);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('fixture-session')),'preserved');assert.match(page.url(),/#fixture$/);
  const evidence=await bounded('cache and private bypass evidence',()=>page.evaluate(async({release,old})=>{
   const keys=await caches.keys(),match=await caches.match('/assets/release-probe.js?v='+release);
   const one=await (await fetch('/api/private-fixture',{headers:{Authorization:'Bearer synthetic'}})).json();
   const two=await (await fetch('/api/private-fixture',{headers:{Authorization:'Bearer synthetic'}})).json();
   const privateCache=await caches.match('/api/private-fixture');
   return {keys,marker:match?await match.text():null,one:one.read,two:two.read,privateCached:!!privateCache};
  },{release,old:versions[0]}));
  assert(evidence.keys.includes(cacheFor(release)));assert(!evidence.keys.includes(cacheFor(versions[0])));
  assert(evidence.marker?.includes(release));assert.equal(evidence.one,1);assert.equal(evidence.two,2);assert(!evidence.privateCached);
  console.log('REAL SERVICE WORKER LIFECYCLE PASSED',engine,'mobile viewport, worker replacement, guarded reload, cache cleanup, session/hash and private API bypass');
 }finally{try{if(context)await bounded('context cleanup',()=>context.close(),15000);}finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));}}
}
module.exports={validateWorker};
