'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/feature-scripts.js','utf8');
function fixture(){
 const scripts=[],window={};
 vm.runInNewContext(source,{window,document:{createElement:()=>({remove(){this.removed=true;}}),head:{append:s=>scripts.push(s)}},setTimeout,clearTimeout});
 return {scripts,window,load:window.LibraryFeatureScripts.load};
}
test('optional dependency requests are deduplicated and loaded on demand',async()=>{
 const {scripts,window,load}=fixture();assert.equal(scripts.length,0);
 const a=load('xlsx'),b=load('xlsx');assert.equal(a,b);assert.equal(scripts.length,1);
 assert.match(scripts[0].src,/xlsx@0\.18\.5/);
 window.XLSX={};scripts[0].onload();assert.equal(await a,true);assert.equal(await load('xlsx'),true);assert.equal(scripts.length,1);
});
test('failed optional dependencies can be retried and unknown names do not load code',async()=>{
 const {scripts,window,load}=fixture();let p=load('zip');scripts[0].onerror();assert.equal(await p,false);assert(scripts[0].removed);
 p=load('zip');window.JSZip={};scripts[1].onload();assert.equal(await p,true);
 assert.equal(await load('constructor'),false);assert.equal(scripts.length,2);
});
test('HTML no longer blocks startup on optional CDN dependencies',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.doesNotMatch(html,/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/(?:xlsx|jszip|html5-qrcode)/);
 assert.match(html,/feature-scripts\.js\?v=1/);
 for(const name of ['barcode','xlsx','zip'])assert(html.includes("LibraryFeatureScripts.load('"+name+"')"));
});
