'use strict';
// Public installation metadata uses the same singleton Appearance row as the web application.
// Only the publishable key is used. No private records, authenticated tokens or user-provided URLs are fetched.
const zlib=require('node:zlib');
const DEFAULT=require('../assets/library-published-fallback.js');
const {upgrade}=require('../assets/library-theme-presets.js');
const base=process.env.SUPABASE_URL||'https://hotysnqorkqbiconjskl.supabase.co';
const key=base==='https://hotysnqorkqbiconjskl.supabase.co'?'sb_publishable_OL7r2hmR6n7OOWY5m-3bRw_Peft2X9q':process.env.SUPABASE_PUBLISHABLE_KEY;
const hex=(value,fallback)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():fallback;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lum=h=>rgb(h).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
function manifest(settings){
 settings=upgrade(settings);
 const primary=hex(settings.primary_color,DEFAULT.primary_color),secondary=hex(settings.secondary_color,DEFAULT.secondary_color);
 const name=String(settings.app_name||DEFAULT.app_name).trim().slice(0,80)||DEFAULT.app_name;
 const icon=(size,mask=false)=>({src:'/api/mobile-icon?size='+size+'&p='+primary.slice(1)+'&s='+secondary.slice(1)+(mask?'&mask=1':''),sizes:size+'x'+size,type:'image/png',purpose:mask?'maskable':'any'});
 return {id:'/',name,short_name:name.length<=18?name:'Library',description:'Manage books, inventory, scanning, lending, returns and your reading guide.',start_url:'/',scope:'/',display:'standalone',background_color:primary,theme_color:primary,icons:[icon(192),icon(512),icon(512,true)]};
}
function crc(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([len,type,data,sum]);}
function png(size,primary,secondary,mask){
 const fg=lum(primary)>.179?'#000000':'#ffffff',bg=rgb(primary),accent=rgb(secondary),ink=rgb(fg),raw=Buffer.alloc((size*4+1)*size);
 // The same open-book and bookmark motif as the inline logo; maskable version keeps artwork in safe zone.
 const book=[[13,22],[21,21],[27,23],[32,25],[37,23],[43,21],[51,22],[51,46],[43,45],[37,46],[32,49],[27,46],[21,45],[13,46],[13,22]];
 const bookmark=[[43,9],[55,9],[55,21],[49,18],[43,21],[43,9]];
 const lines=[[32,25,32,49],[19,29,28,31],[19,36,28,38],[37,31,46,29],[37,38,46,36]];
 function segment(x,y,a,b,c,d){const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2||1)));return Math.hypot(x-a-t*(c-a),y-b-t*(d-b));}
 const stroke=(x,y,points,w)=>points.slice(1).some((v,i)=>segment(x,y,...points[i],...v)<=w/2);
 function polygon(x,y,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const X=(x+.5)*64/size,Y=(y+.5)*64/size,xx=mask?(X-32)/.72+32:X,yy=mask?(Y-32)/.72+32:Y;
  const rounded=Math.hypot(Math.max(Math.abs(X-32)-13,0),Math.max(Math.abs(Y-32)-13,0))<=17;
  let col=bg;if(polygon(xx,yy,bookmark))col=accent;
  if(stroke(xx,yy,book,3)||stroke(xx,yy,bookmark,1.2)||lines.some(l=>segment(xx,yy,...l)<=1))col=ink;
  const offset=y*(size*4+1)+1+x*4;raw[offset]=col[0];raw[offset+1]=col[1];raw[offset+2]=col[2];raw[offset+3]=mask||rounded?255:0;
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
async function handler(req,res){
 if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
 if(req.query.route==='mobile-icon'){
  const size=String(req.query.size)==='192'?192:512;
  const p=hex('#'+String(req.query.p||''),DEFAULT.primary_color),s=hex('#'+String(req.query.s||''),DEFAULT.secondary_color);
  res.setHeader('Content-Type','image/png');res.setHeader('Cache-Control','public, max-age=31536000, immutable');
  return res.status(200).send(req.method==='HEAD'?undefined:png(size,p,s,req.query.mask==='1'));
 }
 let settings=DEFAULT,source='release-snapshot';
 try{if(!key)throw Error('Public branding unavailable');const r=await fetch(base+'/rest/v1/library_app_settings?select=app_name,primary_color,secondary_color,contrast_color&id=eq.1',{headers:{apikey:key,Accept:'application/json'},signal:AbortSignal.timeout(3500),cache:'no-store'});if(!r.ok)throw Error('Public branding unavailable');const rows=await r.json();if(rows?.[0]){settings=rows[0];source='live-published';}}catch{}
 res.setHeader('X-Library-Branding-Source',source);
 res.setHeader('Content-Type','application/manifest+json; charset=utf-8');res.setHeader('Cache-Control','no-store, max-age=0');
 return res.status(200).send(req.method==='HEAD'?undefined:JSON.stringify(manifest(settings)));
}
module.exports=handler;module.exports.manifest=manifest;module.exports.png=png;
