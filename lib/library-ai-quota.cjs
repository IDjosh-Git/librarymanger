'use strict';
// Only allow-listed numeric counters are returned. Never return a key, its label,
// raw upstream response, account identifiers, or billing information.
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const numberHeader=(h,k)=>{const v=h?.get(k);return typeof v==='string'&&/^\d{1,16}$/.test(v)?count(Number(v)):null};
function groqSnapshot(response,now=Date.now()){
 const h=response?.headers,requests={limit:numberHeader(h,'x-ratelimit-limit-requests'),remaining:numberHeader(h,'x-ratelimit-remaining-requests')},tokens={limit:numberHeader(h,'x-ratelimit-limit-tokens'),remaining:numberHeader(h,'x-ratelimit-remaining-tokens')};
 if([requests.limit,requests.remaining,tokens.limit,tokens.remaining].every(x=>x===null))return null;
 return {provider:'groq',observedAt:new Date(now).toISOString(),requestsPerDay:requests,tokensPerMinute:tokens};
}
function routerCounters(data){
 const v=data?.free_model_daily_requests;
 if(!v||typeof v!=='object')return null;
 const daily={used:count(v.used),limit:count(v.limit),remaining:count(v.remaining)};
 return Object.values(daily).some(x=>x!==null)?daily:null;
}
let cached=null,inflight=null;
async function routerQuota(){
 if(!process.env.OPENROUTER_API_KEY)return {status:'not-configured'};
 if(cached&&Date.now()-cached.time<60000)return cached.value;
 if(inflight)return inflight;
 inflight=(async()=>{
  let value;try{
   const response=await fetch('https://openrouter.ai/api/v1/key',{headers:{Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,Accept:'application/json'},signal:AbortSignal.timeout(4000),cache:'no-store'});
   if(!response.ok)value={status:'unavailable'};
   else{const counters=routerCounters((await response.json()).data);value={status:counters?'reported':'not-reported',daily:counters,observedAt:new Date().toISOString()};}
  }catch{value={status:'unavailable'};}
  cached={time:Date.now(),value};return value;
 })().finally(()=>{inflight=null});return inflight;
}
async function quotaReport(){
 return {openrouter:await routerQuota(),groq:{status:process.env.GROQ_API_KEY?'observed-on-request':'not-configured'},gemini:{status:process.env.GEMINI_API_KEY?'dashboard-only':'not-configured'}};
}
module.exports={groqSnapshot,routerCounters,quotaReport};
