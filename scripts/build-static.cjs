'use strict';
// Build an optional static distribution without changing source cascade order.
// All generated CSS lives beside its originals, preserving relative url() resolution.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {optimizeCSS}=require('./optimize-css.cjs');
const {criticalCSS,toneReferences,pruneTones}=require('./critical-css.cjs');
const {gzipSync}=require('node:zlib');
const pages=['index.html','reading-guide.html','book-of-the-week.html'];
const linkPattern=/<link rel="stylesheet" href="(\/?assets\/[^"?#]+\.css(?:\?[^"]*)?)">/g;
const pathFromUrl=url=>url.split('?')[0].replace(/^\//,'');
const versionAsset=(url,release)=>/^(?:\/?assets\/)[^?#]+\.(?:js|css)(?:\?[^#]*)?$/.test(url)?url.split('?')[0]+'?v='+release:url;
const versionHtml=(html,release)=>html.replace(/(<script\b[^>]*?\bsrc="|<link\b[^>]*?\bhref=")((?:\/?assets\/)[^"#]+)(")/gi,(_,a,url,z)=>a+versionAsset(url,release)+z);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,16);
// Scale fixed pixel/viewport typography as well as root-relative rem values. Do not
// change spacing, dimensions, breakpoints, SVG geometry, or relative em/% values.
function scaleTypography(source){
 return source.replace(/(^|[;{])(\s*(?:font-size|font)\s*:\s*)([^;{}]+)/gi,(whole,boundary,property,value)=>{
  if(/var\(--lm-text-scale/.test(value))return whole;
  const scaled=value.replace(/(?<![\w.-])(\d*\.?\d+)(px|vw|vh|vmin|vmax)\b/gi,'calc($1$2 * var(--lm-text-scale,1))');
  return boundary+property+scaled;
 });
}
function scaleHtmlTypography(html){
 return html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,(_,a,b,c)=>a+scaleTypography(b)+c)
  .replace(/(\sstyle=")([^"]*)(")/gi,(_,a,b,c)=>a+scaleTypography(b)+c);
}
function scaleCopiedStyles(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory())scaleCopiedStyles(file);
  else if(entry.name.endsWith('.css'))fs.writeFileSync(file,scaleTypography(fs.readFileSync(file,'utf8')));
 }
}
// Exclude files with ordering-sensitive directives rather than rewriting them.
function eligible(css){return !/@(?:import|charset|namespace)\b/i.test(css);}
function bundlePage(html,readCss,emit){
 const matches=[...html.matchAll(linkPattern)];let runs=[],run=[];
 for(const match of matches){
  const css=readCss(pathFromUrl(match[1]));
  if(run.length&&!/^\s*$/.test(html.slice(run.at(-1).end,match.index))){runs.push(run);run=[];}
  if(!eligible(css)){if(run.length)runs.push(run);run=[];continue;}
  run.push({start:match.index,end:match.index+match[0].length,url:match[1],css});
 }
 if(run.length)runs.push(run);
 const bundles=[];
 for(const group of runs.reverse()){
  if(group.length<2)continue;
  const combined=group.map(x=>'/* source: '+pathFromUrl(x.url)+' */\n'+x.css).join('\n');
  const cleaned=optimizeCSS(combined);
  const css=cleaned.css;
  const name='assets/lm-bundle-'+hash(css)+'.css';
  emit(name,css);
  html=html.slice(0,group[0].start)+'<link rel="stylesheet" href="/'+name+'">'+html.slice(group.at(-1).end);
  bundles.push({name,sources:group.map(x=>x.url),removedDeclarations:cleaned.removed,removedImportant:cleaned.importantRemoved,sourceBytes:Buffer.byteLength(combined),outputBytes:Buffer.byteLength(css)});
 }
 return {html,bundles};
}
// Preserve the original synchronous application execution order while allowing
// HTML and critical CSS to paint without waiting for the large workspace code.
function deferWorkspace(html,read,emit,release){
 const sources=[],keep=new Set(['library-published-fallback.js','library-theme-presets.js','library-branding.js','library-workspace-assets.js']);
 html=html.replace(/<script src="(\/?assets\/[^"]+\.js(?:\?[^"]*)?)"><\/script>/g,(tag,url)=>{
  const name=pathFromUrl(url);if(keep.has(path.basename(name)))return tag;
  if(['scan-upload-dedup.js','scan-stream.js','scan-progress.js','scan-auto-route.js','scan-inventory-match.js'].includes(path.basename(name)))return '<!-- lm-admin-lazy: '+name+' -->';
  sources.push({name,code:read(name)});return '<!-- lm-deferred: '+name+' -->';
 });
 const start='<script>\nwindow.LibraryAuthStartup.start(function(initialAccessView){',i=html.indexOf(start),end=html.indexOf('</script>',i);
 if(i<0||end<0)throw Error('Application script not found');
 const code=html.slice(i+8,end),before=html.slice(0,i);
 const earlier=new Set([...before.matchAll(/<!-- lm-deferred: (.*?) -->/g)].map(m=>m[1]));
 const ordered=[...sources.filter(s=>earlier.has(s.name)),{name:'index.html#application',code},...sources.filter(s=>!earlier.has(s.name))];
 // Separate compilation units preserve script-level strictness and global declarations.
 // The generated defer tags execute in their original order ahead of existing defer scripts.
 const mainName='assets/lm-workspace-'+hash(code)+'.js';emit(mainName,code);
 const tags=ordered.map(s=>'<script defer src="/'+(s.name==='index.html#application'?mainName:s.name)+'?v='+release+'"></script>').join('\n');
 html=html.slice(0,i)+'<!-- lm-application-externalized -->'+html.slice(end+9);
 const anchor='<script src="assets/library-workspace-assets.js?v=1"></script>';
 if(!html.includes(anchor))throw Error('Workspace startup anchor missing');
 html=html.replace(anchor,anchor+'\n'+tags);
 return {html,mainName,mainBytes:Buffer.byteLength(code),scriptOrder:ordered.map(s=>s.name)};
}
// Inline only the small synchronous, local bootstrap units, preserving their
// separate execution scopes and order. The same release hash covers their bytes.
function inlineBootstrap(html,read){
 const allowed=new Set(['library-published-fallback.js','library-theme-presets.js','library-branding.js','library-workspace-assets.js','library-v813-experience.js']);
 return html.replace(/<script src="(\/?assets\/[^"]+\.js(?:\?[^"]*)?)"><\/script>/g,(tag,url)=>{
  const name=pathFromUrl(url);if(!allowed.has(path.basename(name)))return tag;
  const code=read(name);
  if(/<\/script/i.test(code)||/document\.currentScript/.test(code))throw Error('Unsafe inline bootstrap '+name);
  return '<script data-lm-inline="'+name+'">\n'+code+'\n</script>';
 });
}
// The public pages have no interleaved inline style blocks. Combine their
// already-pruned sheets into one render-blocking request in the original order.
// Keep the first link early in the head; do not coalesce the authenticated
// workspace's cascade or move rules across inline styles.
function coalescePublicCSS(html,read,emit){
 const matches=[...html.matchAll(linkPattern)];
 if(matches.length<2)return html;
 const between=html.slice(matches[0].index,matches.at(-1).index+matches.at(-1)[0].length);
 if(/<style\b|<link\b[^>]*\brel=["'](?:alternate |)stylesheet["']/i.test(between.replace(linkPattern,'')))return html;
 const css=matches.map(m=>read(pathFromUrl(m[1])));
 if(css.some(s=>!eligible(s)))return html;
 const combined=css.join('\n'),name='assets/lm-public-'+hash(combined)+'.css';
 emit(name,combined);
 let first=true;
 return html.replace(linkPattern,()=>{if(!first)return '';first=false;return '<link rel="stylesheet" href="/'+name+'">';});
}
function build(root,output){
 const rootPath=path.resolve(root),out=path.resolve(output);
 if(out!==path.join(rootPath,'dist'))throw Error('Output must be the project dist directory.');
 fs.rmSync(out,{recursive:true,force:true});
 fs.mkdirSync(out,{recursive:true});
 fs.cpSync(path.join(root,'assets'),path.join(out,'assets'),{recursive:true});
 scaleCopiedStyles(path.join(out,'assets'));
 fs.copyFileSync(path.join(root,'manifest.webmanifest'),path.join(out,'manifest-fallback.webmanifest'));
 const releaseHash=crypto.createHash('sha256');
 function addReleaseFiles(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const f=path.join(dir,e.name);if(e.isDirectory())addReleaseFiles(f);else if(e.isFile()){releaseHash.update(path.relative(rootPath,f));releaseHash.update(fs.readFileSync(f));}}}
 for(const folder of ['assets','api','lib'])addReleaseFiles(path.join(rootPath,folder));
 for(const file of [...pages,'sw.js','vercel.json','scripts/build-static.cjs','scripts/critical-css.cjs','scripts/optimize-public-images.cjs','package.json'])releaseHash.update(fs.readFileSync(path.join(rootPath,file)));
 const release=releaseHash.digest('hex').slice(0,32);
 fs.writeFileSync(path.join(out,'release.json'),JSON.stringify({release,assetVersion:release}));
 const report=[],bundleNames=new Set(),originals=new Set(),retained=new Set(),startupAssets=new Set();
 const scripts=fs.readdirSync(path.join(out,'assets'),{recursive:true}).filter(name=>name.endsWith('.js')).map(name=>fs.readFileSync(path.join(out,'assets',name),'utf8'));
 // Keep token references from every runtime script and source inline style, including dynamically inserted UI.
 const runtimeSources=[...scripts,...pages.map(page=>fs.readFileSync(path.join(rootPath,page),'utf8'))];
 for(const page of pages){
  const html=fs.readFileSync(path.join(root,page),'utf8');
  const result=bundlePage(scaleHtmlTypography(html),p=>fs.readFileSync(path.join(out,p),'utf8'),(p,css)=>fs.writeFileSync(path.join(out,p),css));
  for(const bundle of result.bundles){bundleNames.add('/'+bundle.name);for(const source of bundle.sources)originals.add('/'+source.replace(/^\//,''));}
  for(const m of result.html.matchAll(linkPattern))retained.add('/'+m[1].replace(/^\//,''));
  let built=result.html,critical=[],workspace=null;
  // Partition positively scoped workspace styles on every page; public
  // reading pages never activate the authenticated workspace.
  const sheets=new Map([...built.matchAll(linkPattern)].map(m=>{const full=pathFromUrl(m[1]),source=fs.readFileSync(path.join(out,full),'utf8');return [full,{source,part:criticalCSS(source)}]}));
  const used=toneReferences([...runtimeSources,...[...sheets.values()].map(s=>s.part.css)]);
  built=built.replace(linkPattern,(tag,url)=>{
   const full=pathFromUrl(url),{source,part}=sheets.get(full),tones=pruneTones(part.css,used);
   if(!part.removed&&!tones.removed){if(page==='index.html')startupAssets.add('/'+full);return tag;}
   const name='assets/lm-critical-'+hash(tones.css)+'.css';fs.writeFileSync(path.join(out,name),tones.css);
   if(page==='index.html')startupAssets.add('/'+name);
   critical.push({full,name,removedRules:part.removed,removedTones:tones.removed,fullBytes:Buffer.byteLength(source),criticalBytes:Buffer.byteLength(tones.css),fullGzip:gzipSync(source).length,criticalGzip:gzipSync(tones.css).length});
   return '<link rel="stylesheet" href="/'+name+'"'+(page==='index.html'?' data-lm-full="/'+full+'?v='+release+'"':'')+'>';
  });
  if(page==='index.html'){
   workspace=deferWorkspace(built,p=>fs.readFileSync(path.join(out,p),'utf8'),(p,code)=>fs.writeFileSync(path.join(out,p),code),release);built=workspace.html;startupAssets.add('/assets/library-workspace-assets.js');
  }
  // The system fallback is stable and avoids an external font download or late font swap.
  built=built.replace(/<link href="https:\/\/fonts\.googleapis\.com\/[^"]+" rel="stylesheet">/g,'').replace(/<link rel="preconnect" href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"(?: crossorigin)?>/g,'');
  built=inlineBootstrap(built,p=>fs.readFileSync(path.join(out,p),'utf8'));
  if(page!=='index.html'){
   built=coalescePublicCSS(built,p=>fs.readFileSync(path.join(out,p),'utf8'),(p,css)=>fs.writeFileSync(path.join(out,p),css));
   // The preloaded hero background is the LCP resource on these pages. The
   // cover is assigned only when the published book renders, avoiding speculative fallback downloads.
   built=built.replace(/<img\b[^>]*\bid="(?:guideCover|spotlightCover)"[^>]*>/g,tag=>tag.replace(/\s+src="assets\/book-stack-fallback\.jpg"/,'').replace(/fetchpriority="high"/,'fetchpriority="low"'));
  }
  fs.writeFileSync(path.join(out,page),versionHtml(built,release).replace(/<head\b[^>]*>/i,tag=>tag+'<meta name="lm-release" content="'+release+'">'));
  report.push({page,before:[...html.matchAll(linkPattern)].length,after:[...result.html.matchAll(linkPattern)].length,bundles:result.bundles,critical,workspace:workspace&&{mainName:workspace.mainName,mainBytes:workspace.mainBytes,scriptOrder:workspace.scriptOrder},sourceHtmlBytes:Buffer.byteLength(html),outputHtmlBytes:Buffer.byteLength(built)});
 }
 let sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 const match=sw.match(/const LOCAL=\[([\s\S]*?)\];/);
 if(!match)throw Error('Service worker asset list not found.');
 const existing=[...match[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 // Only the small public bootstrap set is installed eagerly. All other versioned
 // public assets retain safe on-demand caching in the service worker.
 for(const asset of ['/assets/library-published-fallback.js','/assets/library-theme-presets.js','/assets/library-branding.js','/assets/library-loader.js','/assets/library-modal-experience.js','/assets/pwa-install.js','/assets/icons.svg'])startupAssets.add(asset);
 const cached=[...startupAssets].map(url=>versionAsset(url,release));
 fs.writeFileSync(path.join(out,'asset-budget.json'),JSON.stringify(report,null,2));
 sw=sw.replace(match[0],'const LOCAL='+JSON.stringify(cached)+';');
 const cacheSuffix=hash(release+'|'+[...bundleNames].sort().join('|'));sw=sw.replace('__LM_RELEASE__',release);
 sw=sw.replace(/(lm-app-shell-[a-zA-Z0-9-]+)/g,'$1-build-'+cacheSuffix);
 fs.writeFileSync(path.join(out,'sw.js'),sw);
 return report;
}
if(require.main===module){const root=path.resolve(__dirname,'..');console.log(JSON.stringify(build(root,path.join(root,'dist')),null,2));}
module.exports={bundlePage,eligible,build,scaleTypography,scaleHtmlTypography,deferWorkspace,inlineBootstrap,coalescePublicCSS};
