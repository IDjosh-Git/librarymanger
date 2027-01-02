'use strict';
const {gzipSync,brotliCompressSync,constants}=require('node:zlib');
// Respect negotiation, including q=0. Do not recompress already compressed images.
function encodeText(type,body,header=''){
 const payload=Buffer.isBuffer(body)?body:Buffer.from(body);
 if(payload.length<1024||!(/^(?:text\/|application\/(?:json|javascript|manifest\+json)|image\/svg\+xml)/i.test(type)))return {payload,encoding:null};
 const accepted=new Map(String(header).split(',').map(part=>{const [token,...params]=part.trim().toLowerCase().split(';');const q=params.map(x=>x.trim()).find(x=>x.startsWith('q='));return [token,q?Number(q.slice(2)):1];}));
 const weight=name=>accepted.get(name)??accepted.get('*')??0;
 const br=weight('br'),gz=weight('gzip');
 if(br>0&&br>=gz)return {payload:brotliCompressSync(payload,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}),encoding:'br'};
 if(gz>0)return {payload:gzipSync(payload,{level:6}),encoding:'gzip'};
 return {payload,encoding:null};
}
module.exports={encodeText};
