'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
for(const page of ['index.html','reading-guide.html','book-of-the-week.html']){
 const source=fs.readFileSync(path.join(root,page),'utf8'),built=fs.readFileSync(path.join(dist,page),'utf8');
 const css=s=>(s.match(/<link rel="stylesheet" href="\/?assets\/[^"]+\.css/g)||[]).length;
 assert(css(built)<css(source),page+' stylesheet requests');
 assert.deepEqual(built.match(/<style\b[^>]*>/g),source.match(/<style\b[^>]*>/g),page+' inline style order');
 const normalizeTags=tags=>tags.map(tag=>tag.replace(/data-lm-inline="(assets\/[^"]+\.js)"/,'src="$1"').replace(/(src="\/?assets\/[^"?]+\.js)(?:\?[^"]*)?"/g,'$1"'));
 for(const m of built.matchAll(/<script data-lm-inline="(assets\/[^"]+\.js)">\n([\s\S]*?)\n<\/script>/g))assert.equal(m[2],fs.readFileSync(path.join(dist,m[1]),'utf8'),page+' exact bootstrap source');
 if(page!=='index.html'){assert.deepEqual(normalizeTags(built.match(/<script\b[^>]*>/g)),normalizeTags(source.match(/<script\b[^>]*>/g)),page+' script order');assert(!built.includes('data-lm-full='),page+' no authenticated workspace swap');}
 assert(!built.includes('fonts.googleapis.com'),page+' no remote font requests');
 const pageBudget=JSON.parse(fs.readFileSync(path.join(dist,'asset-budget.json'),'utf8')).find(p=>p.page===page);
 assert(pageBudget.critical.length&&pageBudget.critical.some(x=>x.removedRules>0),page+' positive workspace CSS partition');
 if(page==='index.html'){
  const budget=JSON.parse(fs.readFileSync(path.join(dist,'asset-budget.json'),'utf8')).find(p=>p.page===page);
  assert(budget.workspace.mainBytes>100000&&budget.outputHtmlBytes<budget.sourceHtmlBytes*.5,'main application extracted from initial document');
  assert(budget.critical.length&&budget.critical.reduce((n,x)=>n+x.criticalBytes,0)<budget.critical.reduce((n,x)=>n+x.fullBytes,0),'critical CSS reduced');
  for(const m of built.matchAll(/data-lm-full="([^"?]+)\?v=[^"]+"/g))assert(fs.existsSync(path.join(dist,m[1].replace(/^\//,''))),'full workspace CSS missing');
  const code=fs.readFileSync(path.join(dist,budget.workspace.mainName),'utf8');assert(code.includes('window.LibraryAuthStartup.start(function(initialAccessView)'));
  const names=[...built.matchAll(/<script defer src="\/assets\/([^"?]+)\?v=[^"]+"><\/script>/g)].map(m=>m[1]);
  const expected=budget.workspace.scriptOrder.map(n=>n==='index.html#application'?path.basename(budget.workspace.mainName):path.basename(n));
  assert.deepEqual(names.slice(0,expected.length),expected,'original workspace script dependency order');
 }
 for(const m of built.matchAll(/(?:src|href)="(\/?assets\/[^"?#]+)(?:[?#][^"]*)?"/g)){
  if(/[{}$]/.test(m[1]))continue;
  assert(fs.existsSync(path.join(dist,m[1].replace(/^\//,''))),page+' missing '+m[1]);
 }
 console.log(page+': '+css(source)+' -> '+css(built)+' local CSS requests');
}
const sw=fs.readFileSync(path.join(dist,'sw.js'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'release.json'),'utf8')),release=manifest.release;assert.equal(manifest.assetVersion,release);
assert.match(release,/^[a-f0-9]{32}$/);assert(sw.includes("const RELEASE='"+release+"'"));
for(const page of ['index.html','reading-guide.html','book-of-the-week.html']){const html=fs.readFileSync(path.join(dist,page),'utf8');assert(html.includes('name="lm-release" content="'+release+'"'));for(const m of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\/?assets\/[^"?]+\.(?:js|css)(\?[^\"]*)?"/gi))assert.equal(m[1],'?v='+release,page+' release-scoped asset');}
const local=JSON.parse(sw.match(/const LOCAL=(\[[\s\S]*?\]);/)[1]);
for(const file of local)assert(fs.existsSync(path.join(dist,file.split('?')[0].replace(/^\//,''))),file+' missing in generated cache');
assert.match(sw,/lm-app-shell-[^']+-build-[a-f0-9]{16}/);
assert(fs.existsSync(path.join(dist,'manifest-fallback.webmanifest')));
assert(!fs.existsSync(path.join(dist,'manifest.webmanifest')),'dynamic manifest must not be shadowed by static output');
console.log('Static output, source order and cache assets verified.');

for(const [name,budget] of [['library-reading-fallback.jpg',85000],['book-stack-fallback.jpg',26000]]){const a=fs.statSync(path.join(root,'assets',name)).size,b=fs.statSync(path.join(dist,'assets',name)).size;assert(b<a&&b<=budget,name+' public artwork budget');}
