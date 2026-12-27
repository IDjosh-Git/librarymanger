'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {bundlePage,eligible}=require('../scripts/build-static.cjs');
test('bundles only contiguous stylesheet links, preserving cascade boundaries and asset paths',()=>{
 const link=n=>'<link rel="stylesheet" href="assets/'+n+'.css?v=1">';
 const html=link('a')+'\n'+link('b')+'<style>.x{color:red}</style>'+link('c')+'\n'+link('d')+link('e');
 const css={'assets/a.css':'.x{color:blue}','assets/b.css':'.x{color:green}','assets/c.css':'@import url("remote.css");','assets/d.css':'.x{background:url("book.jpg")}','assets/e.css':'.x{color:black}'};
 const generated=new Map();
 const result=bundlePage(html,p=>css[p],(p,s)=>generated.set(p,s));
 assert.equal(generated.size,2);
 assert.match(result.html,/<style>\.x\{color:red\}<\/style>/);
 assert.match(result.html,/assets\/c\.css\?v=1/);
 assert([...generated.values()].some(x=>x.indexOf('color:blue')<x.indexOf('color:green')&&x.includes('color:blue')));
 assert([...generated.values()].some(x=>x.includes('url("book.jpg")')));
 assert.equal(eligible('@charset "UTF-8";'),false);
});
test('real pages reduce stylesheet requests without removing style boundaries',()=>{
 const root=path.resolve(__dirname,'..');
 for(const page of ['index.html','book-of-the-week.html','reading-guide.html']){
  const html=fs.readFileSync(path.join(root,page),'utf8'),generated=new Map();
  const result=bundlePage(html,p=>fs.readFileSync(path.join(root,p),'utf8'),(p,s)=>generated.set(p,s));
  assert(generated.size>0,page);
  const count=s=>(s.match(/<link rel="stylesheet"/g)||[]).length;
  assert(count(result.html)<count(html),page);
  assert.deepEqual(result.html.match(/<style\b[^>]*>/g),html.match(/<style\b[^>]*>/g),page);
 }
});
