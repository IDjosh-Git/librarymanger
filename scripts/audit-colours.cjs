'use strict';
// Reports candidates for manual semantic migration; never rewrites files.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const files=[...walk(path.join(root,'assets')),...['index.html','reading-guide.html','book-of-the-week.html'].map(p=>path.join(root,p))].filter(p=>/\.(css|html|js|svg)$/.test(p));
const allowed=new Set(['assets/library-branding.js','assets/library-v8-defaults.css']);
const report=files.map(file=>{
 const source=fs.readFileSync(file,'utf8'),relative=path.relative(root,file).split(path.sep).join('/');
 const colour=/(?<![\w-])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})(?![\w-])|\b(?:rgb|rgba|hsl|hsla)\(/gi;
 return {file:relative,centralPalette:allowed.has(relative),literalCandidates:(source.match(colour)||[]).length,legacyReferences:(source.match(/var\(--(?:legacy|component)-color-\d+/g)||[]).length};
}).filter(row=>row.literalCandidates||row.legacyReferences).sort((a,b)=>b.literalCandidates+b.legacyReferences-a.literalCandidates-a.legacyReferences);
console.log(JSON.stringify({note:'Candidates include comments, IDs, logos and non-interface image-processing colours. Review context before migrating.',files:report},null,2));
