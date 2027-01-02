'use strict';
// Build-only optimisation of decorative local artwork. Original source files stay intact.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const assets=[{name:'library-reading-fallback.jpg',width:1000,budget:85000,quality:68},{name:'book-stack-fallback.jpg',width:500,budget:26000,quality:70}];
async function optimize(){
 for(const {name,width,budget,quality} of assets){
  const input=path.join(root,'assets',name),output=path.join(root,'dist','assets',name),original=fs.statSync(input).size;
  let buffer;
  for(let q=quality;q>=54;q-=4){
   buffer=await sharp(input).autoOrient().resize({width,withoutEnlargement:true}).jpeg({quality:q,mozjpeg:true,progressive:true}).toBuffer();
   if(buffer.length<=budget)break;
  }
  if(!buffer||buffer.length>budget||buffer.length>=original)throw Error('Public artwork exceeds delivery budget: '+name);
  fs.writeFileSync(output,buffer);
  console.log(name+': '+original+' -> '+buffer.length+' bytes');
 }
}
optimize().catch(error=>{console.error(error);process.exitCode=1;});
