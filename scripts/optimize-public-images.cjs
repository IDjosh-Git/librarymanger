'use strict';
// Build-only optimisation of decorative local artwork. Original source files stay intact.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const assets=[{name:'library-reading-fallback.jpg',width:1000,budget:85000,quality:68},{name:'book-stack-fallback.jpg',width:500,budget:26000,quality:70}];
async function optimize(){
 for(const {name,width,budget,quality} of assets){
  const input=path.join(root,'assets',name),output=path.join(root,'dist','assets',name),original=fs.statSync(input).size;
  let buffer;
  // Bound both dimensions and progressively shrink only when the real byte
  // budget requires it; keep the original artwork and aspect ratio.
  search: for(const edge of [width,Math.round(width*.85),Math.round(width*.7),Math.round(width*.55),Math.round(width*.45)]){
   for(const q of [quality,62,54]){
    buffer=await sharp(input).autoOrient().resize({width:edge,height:edge,fit:'inside',withoutEnlargement:true}).jpeg({quality:q,mozjpeg:true,progressive:true}).toBuffer();
    console.log(name+' candidate '+edge+'px q'+q+': '+buffer.length+' bytes');
    if(buffer.length<=budget&&buffer.length<original)break search;
   }
  }
  if(!buffer||buffer.length>budget||buffer.length>=original)throw Error('Public artwork exceeds delivery budget: '+name);
  fs.writeFileSync(output,buffer);
  console.log(name+': '+original+' -> '+buffer.length+' bytes');
 }
}
optimize().catch(error=>{console.error(error);process.exitCode=1;});
