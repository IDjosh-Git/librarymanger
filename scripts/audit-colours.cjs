'use strict';
// Enforce the source policy on all shipped CSS, inline style declarations, and generated UI.
// Initial palette, install artwork, and document-image rasterisation are intentional exceptions.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const files=[...walk(path.join(root,'assets')),...['index.html','reading-guide.html','book-of-the-week.html'].map(p=>path.join(root,p))].filter(p=>/\.(css|html|js|svg)$/.test(p));
const palette=new Set(['assets/library-branding.js','assets/library-v8-defaults.css','assets/library-theme-presets.js']);
const artwork=new Set(['assets/book-logo.svg','assets/favicon.svg']);
const hex=/(?<![\w-])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})(?![\w-])|\b(?:rgb|rgba|hsl|hsla)\(/gi;
const named=/(?<![\w-])(?:white|black|red|green|blue|gray|grey|orange|yellow|navy|teal|silver|purple|brown|pink|lime|aqua|fuchsia|maroon|olive|rebeccapurple|tomato)(?![\w-])/gi;
const clean=s=>s.replace(/\/\*[\s\S]*?\*\//g,'');
const legacy=/--(?:legacy|component)-color-\d+/g;
const violations=[],exceptions=[];
function report(file,kind,token){violations.push({file,kind,token:token.slice(0,120)});}
function css(file,source){
 const noComments=clean(source);
 for(const m of noComments.matchAll(/(?:^|[;{])\s*((?:--[\w-]+|(?:-webkit-)?[a-z][\w-]*))\s*:\s*([^;{}]*)(?=[;}]|$)/gi)){
  if(!/^(?:--|(?:-webkit-)?(?:color|background|border|outline|box-shadow|text-shadow|fill|stroke|stop-color|accent-color|caret-color|text-decoration|filter|column-rule))/i.test(m[1]))continue;
  const value=m[2].replace(/url\((?:[^)"']|"[^"]*"|'[^']*')*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi,'');
  for(const match of value.matchAll(hex))report(file,'literal CSS colour',match[0]);
  for(const match of value.matchAll(named))report(file,'named CSS colour',match[0]);
 }
}
for(const file of files){
 const source=fs.readFileSync(file,'utf8'),relative=path.relative(root,file).split(path.sep).join('/');
 for(const match of source.matchAll(legacy))report(relative,'numbered colour token',match[0]);
 if(palette.has(relative)||artwork.has(relative)){exceptions.push({file:relative,reason:palette.has(relative)?'Central generated theme':'Static default/installation artwork; runtime logo and favicon are themed'});continue;}
 if(relative.endsWith('.css'))css(relative,source);
 if(relative.endsWith('.html')){
  for(const m of source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))css(relative,m[1]);
  for(const m of source.matchAll(/\bstyle="([^"]*)"/gi))css(relative,m[1]);
 }
 // Rasterisation canvases deliberately use white so OCR inputs are independent of UI appearance.
 const runtime=source.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\b(?:ctx|context)\.fillStyle\s*=\s*['"]#(?:fff|ffffff)['"]/gi,'');
 if(relative.endsWith('.js')||relative.endsWith('.html')){
  for(const m of runtime.matchAll(/(?:\.style\.(?:color|background(?:Color)?|borderColor|fill|stroke)\s*=\s*|(?:fill|stroke|stop-color)=['"])(['"]?)(#[\da-f]{3,8}\b)/gi))report(relative,'runtime literal interface colour',m[2]);
 }
}
console.log(JSON.stringify({filesScanned:files.length,violations,exceptions},null,2));
if(violations.length)process.exitCode=1;
