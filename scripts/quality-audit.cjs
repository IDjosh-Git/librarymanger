'use strict';
// Repeatable lab audit of the generated distribution. No real accounts, provider
// calls, production traffic or personal data. Lighthouse scores are lab baselines;
// INP is a field metric, so the controlled interaction sample is labelled separately.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const {encodeText}=require('./lab-http-encoding.cjs');
const {mockSupabase,settings}=require('./browser-release-smoke.cjs');
const dist=path.resolve(__dirname,'../dist'),out=path.resolve(__dirname,'../artifacts/quality');
const targets={lcpMs:2500,cls:0.1,interactionSampleMs:200,performance:90,accessibility:95,bestPractices:95};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
function runCLI(args){return new Promise((resolve,reject)=>{const child=spawn(process.execPath,[path.resolve('node_modules/lighthouse/cli/index.js'),...args],{stdio:'inherit'});const timer=setTimeout(()=>{child.kill('SIGKILL');reject(Error('Lighthouse exceeded 120 seconds'))},120000);child.on('error',error=>{clearTimeout(timer);reject(error)});child.on('exit',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Lighthouse exit '+code))});});}
const numeric=x=>Number.isFinite(x)?x:null;
const score=(report,key)=>Number.isFinite(report.categories?.[key]?.score)?Math.round(report.categories[key].score*100):null;
function verdict(value,target,upper){return value===null?'not measured':(upper?value<=target:value>=target)?'met':'below target';}
async function main(){
 fs.mkdirSync(out,{recursive:true});fs.copyFileSync(path.join(dist,'asset-budget.json'),path.join(out,'asset-budget.json'));
 const mobile=require('../lib/endpoint-mobile-branding.cjs');
 const server=http.createServer((req,res)=>{
  // Chrome uses this same loopback listener as a deny-only proxy for external requests.
  if(!req.url.startsWith('/')){res.writeHead(403,{'Connection':'close'});res.end();return;}
  const u=new URL(req.url,'http://127.0.0.1');
  // Vercel negotiates compression for text assets. Reproduce that transport
  // behaviour, rather than measuring an unrealistic uncompressed origin.
  const send=(type,body)=>{
   const {payload,encoding}=encodeText(type,body,req.headers['accept-encoding']);
   const headers={'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Accept-Encoding','Content-Length':payload.length};
   if(encoding)headers['Content-Encoding']=encoding;
   res.writeHead(200,headers);res.end(payload);
  };
  if(u.pathname==='/__fixture-sdk.js')return send('text/javascript',mockSupabase);
  if(u.pathname==='/manifest.webmanifest')return send('application/manifest+json',JSON.stringify(mobile.manifest(settings)));
  if(u.pathname==='/api/mobile-icon')return send('image/png',mobile.png(u.searchParams.get('size')==='192'?192:512,settings.primary_color,settings.secondary_color,u.searchParams.get('mask')==='1'));
  if(u.pathname.startsWith('/api/'))return send('application/json',JSON.stringify({status:'fixture'}));
  const file=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  if(file.endsWith('.html')){let html=fs.readFileSync(file,'utf8').replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"']+/g,'/__fixture-sdk.js');
   if(u.searchParams.get('fixture')==='workspace')html=html.replace(/<head\b[^>]*>/i,tag=>tag+'<script>window.__fixtureRole="admin";</script>');
   return send('text/html; charset=utf-8',html);
  }
  send(mime[path.extname(file)]||'application/octet-stream',fs.readFileSync(file));
 });
 server.on('connect',(_request,socket)=>{socket.on('error',()=>socket.destroy());socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')});
 server.on('clientError',(_error,socket)=>{socket.on('error',()=>{});socket.destroy()});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const chromeFlags='--headless --no-sandbox --disable-dev-shm-usage --disable-background-networking --proxy-server='+origin+' --proxy-bypass-list=127.0.0.1;localhost';
 const report={scope:'Synthetic local lab; negotiated CDN-style compression; not production field data',targets,release:JSON.parse(fs.readFileSync(path.join(dist,'release.json'),'utf8')).release,pages:[],interactions:null,errors:[]};
 let browser;
 try{
  for(const [name,url,desktop] of [['sign-in-mobile','/',false],['sign-in-desktop','/',true],['collection-workspace-mobile','/?fixture=workspace#dashboard',false],['weekly-pick-mobile','/book-of-the-week.html',false],['reading-guide-mobile','/reading-guide.html',false]]){
   const dest=path.join(out,name+'.json');
   try{await runCLI([origin+url,'--quiet','--only-categories=performance,accessibility,best-practices','--output=json','--output-path='+dest,'--chrome-flags='+chromeFlags,...(desktop?['--preset=desktop']:[])]);
    const r=JSON.parse(fs.readFileSync(dest,'utf8'));if(r.runtimeError)throw Error(r.runtimeError.code+': '+r.runtimeError.message);
    const measured={lcpMs:numeric(r.audits?.['largest-contentful-paint']?.numericValue),cls:numeric(r.audits?.['cumulative-layout-shift']?.numericValue),performance:score(r,'performance'),accessibility:score(r,'accessibility'),bestPractices:score(r,'best-practices')};
    const status=Object.fromEntries(Object.entries(measured).map(([k,v])=>[k,verdict(v,targets[k],k==='lcpMs'||k==='cls')]));
    report.pages.push({name,measured,status,tbtMs:numeric(r.audits?.['total-blocking-time']?.numericValue)});
   }catch(error){report.errors.push({name,error:String(error.message).slice(0,300)});}
  }
  browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:768}});
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await context.addInitScript(()=>{window.__lmLabEvents=[];try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.interactionId)window.__lmLabEvents.push({id:e.interactionId,duration:e.duration});}).observe({type:'event',buffered:true,durationThreshold:16});}catch{}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.name));
  await page.goto(origin+'/?fixture=workspace#dashboard',{waitUntil:'load'});await page.locator('#dashboard.active').waitFor({state:'visible'});
  const samples=[];for(const name of ['inventory','review','dashboard','inventory','dashboard']){
   const action=page.locator('#workspaceNavigation button[data-tab="'+name+'"]:visible').first();await action.waitFor({state:'visible'});const start=Date.now();await action.click();await page.locator('#'+name+'.active').waitFor({state:'visible'});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));samples.push({destination:name,clickToTwoFramesMs:Date.now()-start});
  }
  await page.waitForTimeout(250);const durations=await page.evaluate(()=>{const map=new Map();for(const e of window.__lmLabEvents)map.set(e.id,Math.max(map.get(e.id)||0,e.duration));return [...map.values()].sort((a,b)=>a-b);});
  const sample=durations.length?durations.at(-1):null;
  report.interactions={scope:'Small controlled navigation sample; not field INP',eventTimingCount:durations.length,maxEventTimingMs:sample,targetStatus:verdict(sample,targets.interactionSampleMs,true),clickToPaintProxy:samples,unhandledJavaScriptErrors:errors.length};
  if(errors.length)report.errors.push({name:'workspace-interactions',error:errors.length+' unhandled JavaScript errors'});
  await context.close();
 }catch(error){report.errors.push({name:'quality audit',error:String(error.message).slice(0,300)});}
 finally{await browser?.close();server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));console.log('QUALITY AUDIT',JSON.stringify(report));if(process.env.GITHUB_STEP_SUMMARY){const rows=report.pages.map(p=>'| '+p.name+' | '+Object.values(p.measured).map(v=>v??'N/A').join(' | ')+' |').join('\n');fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Synthetic quality baseline\n\n| Page | LCP ms | CLS | Performance | Accessibility | Best practices |\n|---|---:|---:|---:|---:|---:|\n'+rows+'\n\n'+(report.errors.length?'Audit errors: '+report.errors.length+' (see artifact).\n':'')+'Field INP and real-device measurements are not available from this fixture.\n');}const missed=report.pages.flatMap(p=>Object.entries(p.status).filter(([,status])=>status!=='met').map(([metric,status])=>p.name+' '+metric+': '+status));if(report.pages.length!==5)missed.push('Incomplete page measurements');if(report.interactions?.targetStatus!=='met'||report.interactions?.unhandledJavaScriptErrors!==0)missed.push('Interaction target not met or incomplete');if(missed.length)console.error('QUALITY GATE FAILED',missed.join('; '));if(report.errors.length||missed.length)process.exitCode=1;}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
