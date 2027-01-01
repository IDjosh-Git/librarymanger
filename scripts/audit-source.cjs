'use strict';
// Audit all shipped styles/scripts (including inline scripts and styles) and cache
// references. CSS duplicates are reported, not blindly deleted: media/layer
// overrides, fallbacks and state-specific declarations can be intentional.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {topLevelParts,optimizeCSS}=require('./optimize-css.cjs');
const root=path.resolve(__dirname,'..');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const rel=p=>path.relative(root,p).split(path.sep).join('/');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pages=['index.html','reading-guide.html','book-of-the-week.html'],errors=[],files=[],refs=new Set();
let inlineScripts=0,inlineStyles=0;
function checkCSS(name,source){try{topLevelParts(source,'rule');const r=optimizeCSS(source);files.push({file:name,type:'css',exactDuplicateDeclarations:r.removed});}catch(e){errors.push({file:name,error:e.message});}}
function checkJS(name,source){try{new vm.Script(source,{filename:name});files.push({file:name,type:'js'});}catch(e){errors.push({file:name,error:e.message});}}
for(const p of walk(path.join(root,'assets'))){const name=rel(p);if(name.endsWith('.css'))checkCSS(name,read(name));else if(name.endsWith('.js'))checkJS(name,read(name));}
checkJS('sw.js',read('sw.js'));
for(const page of pages){const html=read(page);
 for(const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)){inlineStyles++;checkCSS(page+'#style-'+inlineStyles,m[1]);}
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(/\bsrc\s*=/.test(m[1])||/\btype\s*=\s*["'](?:application\/(?:json|ld\+json)|importmap)["']/i.test(m[1]))continue;if(m[2].trim()){inlineScripts++;checkJS(page+'#script-'+inlineScripts,m[2]);}}
 for(const m of html.matchAll(/(?:src|href)="(\/?assets\/[^"?#]+\.(?:css|js)(?:\?[^"]*)?)"/g)){const url='/'+m[1].replace(/^\//,'');refs.add(url);if(!fs.existsSync(path.join(root,url.split('?')[0].slice(1))))errors.push({file:page,error:'Missing '+url});}
}
const cache=read('sw.js').match(/const LOCAL=\[([\s\S]*?)\];/);
const cached=new Set([...cache[1].matchAll(/'([^']+)'/g)].map(m=>m[1]));
for(const url of refs)if(!cached.has(url))errors.push({file:'sw.js',error:'Missing exact static asset URL '+url});
for(const url of cached){const base=url.split('?')[0];if([...refs].some(ref=>ref.split('?')[0]===base)&&!refs.has(url))errors.push({file:'sw.js',error:'Stale static asset URL '+url});}
const legacy=read('assets/library-manager-v542.css');
for(const m of legacy.matchAll(/([^{}]+)\{([^{}]+)\}/g)){if(/^(?:body\[data-account="in"\] \.layout|body\[data-account="in"\] main)$/.test(m[1].trim())&&/(?:^|;)\s*(?:grid-template-columns|gap|max-width|padding-bottom)\s*:/.test(m[2]))errors.push({file:'assets/library-manager-v542.css',error:'Legacy signed-in shell geometry: '+m[1].trim()});}
const report={css:files.filter(f=>f.type==='css').length,js:files.filter(f=>f.type==='js').length,inlineScripts,inlineStyles,htmlAssetURLs:refs.size,precacheURLs:cached.size,exactDuplicateDeclarations:files.reduce((n,f)=>n+(f.exactDuplicateDeclarations||0),0),files,errors};
console.log(JSON.stringify(report,null,2));
if(errors.length)process.exitCode=1;
