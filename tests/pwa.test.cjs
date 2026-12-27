const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
test('install metadata and correctly sized icons',()=>{const m=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));assert.equal(m.display,'standalone');assert.equal(m.start_url,'/');for(const page of ['index.html','book-of-the-week.html','reading-guide.html'])assert.match(fs.readFileSync(page,'utf8'),/rel="manifest" href="\/manifest\.webmanifest"/);for(const icon of m.icons){const data=fs.readFileSync('.'+icon.src);if(icon.type==='image/png'){const [w,h]=icon.sizes.split('x').map(Number);assert.equal(data.readUInt32BE(16),w);assert.equal(data.readUInt32BE(20),h);}}});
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
  assert.match(html,/src="\/assets\/pwa-install\.js"/);
  assert.match(html,/href="\/assets\/connection-state\.css"/);
 }
 const sw=fs.readFileSync('sw.js','utf8');assert.match(sw,/\/assets\/connection-state\.css/);
});
