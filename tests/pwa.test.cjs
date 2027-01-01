const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
test('install metadata preserves identity and follows the published Appearance',()=>{
 const {manifest,png}=require('../lib/endpoint-mobile-branding.cjs');
 const m=manifest({app_name:'Test Library',primary_color:'#03267c',secondary_color:'#1669f8'});
 assert.equal(m.display,'standalone');assert.equal(m.id,'/');assert.equal(m.start_url,'/');assert.equal(m.theme_color,'#03267c');assert.equal(m.background_color,'#03267c');
 for(const page of ['index.html','book-of-the-week.html','reading-guide.html'])assert.match(fs.readFileSync(page,'utf8'),/rel="manifest" href="\/manifest\.webmanifest"/);
 for(const icon of m.icons){const u=new URL(icon.src,'https://app.test'),size=Number(u.searchParams.get('size'));assert.equal(u.searchParams.get('p'),'03267c');assert.equal(u.searchParams.get('s'),'1669f8');const data=png(size,'#03267c','#1669f8',icon.purpose==='maskable');assert.equal(data.readUInt32BE(16),size);assert.equal(data.readUInt32BE(20),size);assert.equal(data.subarray(1,4).toString(),'PNG');}
 assert.notEqual(manifest({primary_color:'#4338a0'}).icons[0].src,m.icons[0].src);
 assert.notEqual(manifest({}).theme_color,'#144e58');
});
test('worker does not intercept account, API, authentication or arbitrary resource requests',()=>{const events={};vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{URL, self:{location:{origin:'https://app.test'},addEventListener:(name,fn)=>events[name]=fn}});for(const path of ['/api/book-chat','/auth','/rest','/private-record.json','/index.html?code=secret','/assets/pwa-icon-192.png?token=secret','https://other.test/']){let called=false;events.fetch({request:{url:new URL(path,'https://app.test').href,method:'GET',mode:'navigate',headers:new Headers()},respondWith:()=>called=true});assert.equal(called,false,path);}});


test('offline navigation returns a dedicated no-store error instead of cached app HTML',async()=>{
 const events={};let cacheMatches=0;
 const cache={match:async()=>{cacheMatches++;return new Response('STALE DASHBOARD')},put:async()=>{}};
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{URL,Response,Request,AbortController,setTimeout,clearTimeout,fetch:async()=>{throw new Error('offline')},caches:{open:async()=>cache},self:{location:{origin:'https://app.test'},addEventListener:(name,fn)=>events[name]=fn}});
 for(const path of ['/','/index.html','/book-of-the-week.html','/reading-guide.html']){
  let pending;
  events.fetch({request:{url:new URL(path,'https://app.test').href,method:'GET',mode:'navigate',headers:new Headers()},respondWith:p=>pending=p});
  const result=await pending;assert.equal(result.status,503);assert.equal(result.headers.get('Cache-Control'),'no-store');assert.match(await result.text(),/Connection unavailable/);
 }
 assert.equal(cacheMatches,0);
});
test('all app pages load shared connection-state assets',()=>{
 for(const path of ['index.html','book-of-the-week.html','reading-guide.html']){
  const html=fs.readFileSync(path,'utf8');
  assert.match(html,/src="\/assets\/pwa-install\.js(?:\?v=[^"]+)?"/);
  assert.match(html,/href="\/assets\/connection-state\.css(?:\?v=[^"]+)?"/);
 }
 const sw=fs.readFileSync('sw.js','utf8');assert.match(sw,/\/assets\/connection-state\.css/);
});

test('manifest retains verified release branding on a restricted live API and accepts later published changes',async()=>{
 const handler=require('../lib/endpoint-mobile-branding.cjs'),snapshot=require('../assets/library-published-fallback.js');
 const original=global.fetch;
 const send=async()=>{const headers={};let body;const response={setHeader:(k,v)=>headers[k]=v,status(n){assert.equal(n,200);return this},send(v){body=v;return this}};await handler({method:'GET',query:{route:'mobile-manifest'}},response);return {headers,manifest:JSON.parse(body)}};
 try{
  global.fetch=async()=>({ok:false,status:402});
  const restricted=await send();assert.equal(restricted.headers['X-Library-Branding-Source'],'release-snapshot');assert.equal(restricted.manifest.theme_color,snapshot.primary_color);
  assert.deepEqual(restricted.manifest,JSON.parse(fs.readFileSync('manifest.webmanifest','utf8')));
  global.fetch=async()=>({ok:true,json:async()=>[{app_name:'Updated Library',primary_color:'#4338a0',secondary_color:'#6366b5'}]});
  const live=await send();assert.equal(live.headers['X-Library-Branding-Source'],'live-published');assert.equal(live.manifest.theme_color,'#4338a0');
 }finally{global.fetch=original}
 for(const p of ['index.html','reading-guide.html','book-of-the-week.html']){const h=fs.readFileSync(p,'utf8');assert.equal((h.match(/rel="apple-touch-icon"/g)||[]).length,1);assert(!h.includes('rel="apple-touch-icon" href="/assets/pwa-icon-192.png"'));assert(h.indexOf('library-published-fallback.js')<h.indexOf('library-branding.js'))}
});

test('mobile metadata upgrades the complete legacy preset without changing custom colours',()=>{const {manifest}=require('../lib/endpoint-mobile-branding.cjs');assert.equal(manifest({primary_color:'#03267c',secondary_color:'#1669f8',contrast_color:'#f6f7f9'}).theme_color,'#123ba6');assert.equal(manifest({primary_color:'#03267c',secondary_color:'#1669f8',contrast_color:'#123456'}).theme_color,'#03267c');});

test('release updater defers active work, refreshes once, and never reloads on same release',async()=>{
 const source=fs.readFileSync('assets/pwa-install.js','utf8'),old='a'.repeat(32),next='b'.repeat(32);
 let remote=old,now=0,reloads=0,busy=true,notice=null;
 const listeners={},intervals=[],storage=new Map(),span={},button={};
 const document={readyState:'complete',hidden:false,querySelector:s=>s.startsWith('meta')?{content:old}:null,addEventListener:(n,f)=>listeners['doc:'+n]=f,getElementById:id=>id==='lm-connection-dialog'?{}:notice,createElement:()=>({setAttribute(){},querySelector:s=>s==='span'?span:button,remove(){notice=null}}),body:{append(el){notice=el}}};
 const window={isSecureContext:true,LibraryUpdateCanReload:()=>!busy,addEventListener:(n,f)=>listeners[n]=f,confirm:()=>true};
 vm.runInNewContext(source,{document,window,navigator:{onLine:true},Date:{now:()=>now},fetch:async()=>({ok:true,json:async()=>({release:remote})}),AbortSignal,AbortController,setTimeout,clearTimeout,console,setInterval:f=>intervals.push(f),sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{reload:()=>reloads++}});
 const tick=async()=>{await new Promise(setImmediate);await new Promise(setImmediate)};
 await tick();assert.equal(reloads,0);assert.equal(notice,null);
 remote=next;now=10000;listeners.focus();await tick();assert.equal(reloads,0);assert.equal(button.disabled,true);assert.match(span.textContent,/Finish your work/);
 busy=false;intervals[1]();await tick();assert.equal(reloads,1);intervals[1]();await tick();assert.equal(reloads,1);
});
