'use strict';
// Pure routing and SSE parser; no credentials or private data cached.
const PAGE_NAMES=Object.freeze({dashboard:'Overview',inventory:'Inventory',shelfScan:'Scan',review:'Review',scanned:'Scanned books',lend:'Lending',return:'Returns',history:'Loan history',notifications:'Notifications',dailyLog:'Daily visit register',attendance:'Attendance',featuredAdmin:'Editorial Studio',adminDirectory:'Administrator directory',contactSettings:'Contact settings',accountSettings:'Account settings',spotlight:'Book of the Week',guide:'Reading Guide'});
const pageName=value=>Object.hasOwn(PAGE_NAMES,value)?PAGE_NAMES[value]:'';
function providerOrder(providers,{search=false,question=''}={}){
 const complex=search||question.length>350||/\b(?:research|compare|analyse|analyze|explain in detail|essay|sources)\b/i.test(question);
 const order=complex?['gemini','groq','openrouter']:['groq','gemini','openrouter'];
 return order.filter(x=>providers.includes(x));
}
async function sequential(providers,run,{signal,onAttempt=()=>{},timeout=8000,deadline=24000}={}){
 const start=Date.now(),failures=[];
 for(const provider of providers){
  if(signal?.aborted)throw signal.reason||new Error('Cancelled');
  const remaining=deadline-(Date.now()-start);if(remaining<=0)break;
  const timer=AbortSignal.timeout(Math.max(1,Math.min(timeout,remaining)));
  const scoped=signal?AbortSignal.any([signal,timer]):timer;
  onAttempt(provider);
  try{return await run(provider,scoped)}catch(error){if(signal?.aborted)throw signal.reason||error;failures.push({provider,error});}
 }
 const error=Object.assign(new Error('The assistant is temporarily unavailable.'),{status:failures.length&&failures.every(x=>x.error?.status===429)?429:503,failures});throw error;
}
async function readSSE(body,onData){
 if(!body)throw new Error('Empty stream');
 const decoder=new TextDecoder();let buffer='';
 for await(const chunk of body){
  buffer+=decoder.decode(chunk,{stream:true});if(buffer.length>250000)throw new Error('Oversized stream event');
  let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i).trim();buffer=buffer.slice(i+1);if(!line.startsWith('data:'))continue;const raw=line.slice(5).trim();if(!raw||raw==='[DONE]')continue;const data=JSON.parse(raw);if(data.error)throw Object.assign(new Error('Provider stream error'),{status:Number(data.error.code)||502});onData(data);}
 }
 buffer+=decoder.decode();const last=buffer.trim();if(last.startsWith('data:')&&last.slice(5).trim()!=='[DONE]'){const data=JSON.parse(last.slice(5).trim());if(data.error)throw new Error('Provider stream error');onData(data);}
}
module.exports={pageName,providerOrder,sequential,readSSE};
