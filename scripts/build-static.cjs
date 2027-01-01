'use strict';
// Build an optional static distribution without changing source cascade order.
// All generated CSS lives beside its originals, preserving relative url() resolution.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {optimizeCSS}=require('./optimize-css.cjs');
const {initialCSS}=require('./initial-css.cjs');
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
 for(const file of [...pages,'sw.js','vercel.json','scripts/build-static.cjs','scripts/initial-css.cjs'])releaseHash.update(fs.readFileSync(path.join(rootPath,file)));
 const release=releaseHash.digest('hex').slice(0,32);
 fs.writeFileSync(path.join(out,'release.json'),JSON.stringify({release,assetVersion:release}));
 const report=[],bundleNames=new Set(),originals=new Set(),retained=new Set(),initialAssets=new Set(),lazyAssets=new Set();
 for(const page of pages){
  const html=fs.readFileSync(path.join(root,page),'utf8');
  const result=bundlePage(scaleHtmlTypography(html),p=>fs.readFileSync(path.join(out,p),'utf8'),(p,css)=>fs.writeFileSync(path.join(out,p),css));
  for(const bundle of result.bundles){bundleNames.add('/'+bundle.name);for(const source of bundle.sources)originals.add('/'+source.replace(/^\//,''));}
  for(const m of result.html.matchAll(linkPattern))retained.add('/'+m[1].replace(/^\//,''));
  let generated=result.html,initialSavings=0,omittedRules=0;
  if(page==='index.html'){
   generated=generated.replace(linkPattern,(tag,url)=>{
    const original=pathFromUrl(url),source=fs.readFileSync(path.join(out,original),'utf8'),cut=initialCSS(source);
    if(!cut.omitted||cut.css.length>=source.length)return tag;
    const name='assets/lm-initial-'+hash(cut.css)+'.css';fs.writeFileSync(path.join(out,name),cut.css);
    initialAssets.add('/'+name);lazyAssets.add('/'+original);
    initialSavings+=Buffer.byteLength(source)-Buffer.byteLength(cut.css);omittedRules+=cut.omitted;
    return '<link rel="stylesheet" href="/'+name+'" data-lm-full-href="'+versionAsset('/'+original,release)+'">';
   });
   // Keep the original auth bootstrap inline. Externalize only the large
   // workspace factory, with defer so parsing no longer blocks first paint.
   const pattern=/<script>\s*(window\.LibraryAuthStartup\.start\(function\(initialAccessView\)\{[\s\S]*?)<\/script>/;
   const boot=generated.match(pattern);if(!boot)throw Error('Workspace startup script missing');
   const name='assets/lm-workspace-'+hash(boot[1])+'.js';fs.writeFileSync(path.join(out,name),boot[1]);
   generated=generated.replace(pattern,'<script defer src="/'+name+'" data-lm-workspace-boot></script>');
   lazyAssets.add('/'+name);
   // The two footer scripts used to run after the inline workspace factory.
   // Keep their execution after the new deferred factory.
   generated=generated.replace(/<script src="(assets\/(?:account-settings-rc89|library-v813-experience)\.js[^"]*)">/g,'<script defer src="$1">');
  }
  fs.writeFileSync(path.join(out,page),versionHtml(generated,release).replace(/<head\b[^>]*>/i,tag=>tag+'<meta name="lm-release" content="'+release+'">'));
  report.push({page,before:[...html.matchAll(linkPattern)].length,after:[...result.html.matchAll(linkPattern)].length,bundles:result.bundles,initialSavings,omittedRules});
 }
 let sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 const match=sw.match(/const LOCAL=\[([\s\S]*?)\];/);
 if(!match)throw Error('Service worker asset list not found.');
 const existing=[...match[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 // This app requires a live connection. Cache public assets as they are requested;
 // do not compete with a cold sign-in for every scanner, CSS bundle and public image.
 const eager=/^\/assets\/(?:library-published-fallback|library-theme-presets|library-branding|library-loader|library-assets|pwa-install)\.js(?:\?|$)/;
 const cached=[...new Set([...existing.filter(x=>eager.test(x)),...initialAssets].map(url=>versionAsset(url,release)))];
 sw=sw.replace(match[0],'const LOCAL='+JSON.stringify(cached)+';');
 const cacheSuffix=hash(release+'|'+[...bundleNames].sort().join('|'));sw=sw.replace('__LM_RELEASE__',release);
 sw=sw.replace(/(lm-app-shell-[a-zA-Z0-9-]+)/g,'$1-build-'+cacheSuffix);
 fs.writeFileSync(path.join(out,'sw.js'),sw);
 return report;
}
if(require.main===module){const root=path.resolve(__dirname,'..');console.log(JSON.stringify(build(root,path.join(root,'dist')),null,2));}
module.exports={bundlePage,eligible,build,scaleTypography,scaleHtmlTypography};
