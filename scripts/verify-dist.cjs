'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
for(const page of ['index.html','reading-guide.html','book-of-the-week.html']){
 const source=fs.readFileSync(path.join(root,page),'utf8'),built=fs.readFileSync(path.join(dist,page),'utf8');
 const css=s=>(s.match(/<link rel="stylesheet" href="\/?assets\/[^"]+\.css/g)||[]).length;
 assert(css(built)<css(source),page+' stylesheet requests');
 assert.deepEqual(built.match(/<style\b[^>]*>/g),source.match(/<style\b[^>]*>/g),page+' inline style order');
 const normalizeTags=tags=>tags.map(tag=>tag.replace(/(src="\/?assets\/[^"?]+\.js)(?:\?[^\"]*)?"/g,'$1"'));
 const sourceTags=normalizeTags(source.match(/<script\b[^>]*>/g)),builtTags=normalizeTags(built.match(/<script\b[^>]*>/g)).map(tag=>tag.includes('data-lm-workspace-boot')?'<script>':tag.replace(/^<script defer src="(assets\/(?:account-settings-rc89|library-v813-experience)\.js)">/,'<script src="$1">'));
 assert.deepEqual(builtTags,sourceTags,page+' script order');
 if(page==='index.html'){
  const boot=built.match(/<script defer src="(\/assets\/lm-workspace-[a-f0-9]+\.js)\?[^"]+" data-lm-workspace-boot>/);
  assert(boot,'external workspace boot');assert(fs.readFileSync(path.join(dist,boot[1].slice(1)),'utf8').startsWith('window.LibraryAuthStartup.start'));
  const links=[...built.matchAll(/href="(\/assets\/lm-initial-[a-f0-9]+\.css)\?[^"]+" data-lm-full-href="(\/assets\/[^"?]+)\?[^"]+"/g)];
  assert(links.length,'initial styles generated');let saved=0;for(const m of links){const a=fs.statSync(path.join(dist,m[1].slice(1))).size,b=fs.statSync(path.join(dist,m[2].slice(1))).size;assert(a<b,'initial CSS smaller');saved+=b-a;}console.log('Initial CSS bytes avoided:',saved);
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
