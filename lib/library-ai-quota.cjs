'use strict';
// Never return raw provider payloads, account identifiers, API keys or billing details.
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const numberHeader=(h,k)=>{const v=h?.get(k);return typeof v==='string'&&/^\d{1,16}$/.test(v)?count(Number(v)):null};
function groqSnapshot(response,now=Date.now()){
 const h=response?.headers,requests={limit:numberHeader(h,'x-ratelimit-limit-requests'),remaining:numberHeader(h,'x-ratelimit-remaining-requests')},tokens={limit:numberHeader(h,'x-ratelimit-limit-tokens'),remaining:numberHeader(h,'x-ratelimit-remaining-tokens')};
 if([requests.limit,requests.remaining,tokens.limit,tokens.remaining].every(x=>x===null))return null;
 return {provider:'groq',observedAt:new Date(now).toISOString(),requestsPerDay:requests,tokensPerMinute:tokens};
}
function routerCounters(data){const v=data?.free_model_daily_requests;if(!v||typeof v!=='object')return null;const daily={used:count(v.used),limit:count(v.limit),remaining:count(v.remaining)};return Object.values(daily).some(x=>x!==null)?daily:null}
let cached=null,inflight=null;
async function probe(url,headers){try{const r=await fetch(url,{headers,signal:AbortSignal.timeout(5000),cache:'no-store',redirect:'error'});if(!r.ok)return {status:r.status===401||r.status===403?'access-denied':r.status===429?'rate-limited':'unavailable'};return {status:'reachable',data:await r.json()}}catch{return {status:'unavailable'}}}
async function quotaReport(){
 if(cached&&Date.now()-cached.time<60000)return cached.value;if(inflight)return inflight;
 inflight=(async()=>{
  const [router,gemini,groq]=await Promise.all([
   process.env.OPENROUTER_API_KEY?probe('https://openrouter.ai/api/v1/key',{Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,Accept:'application/json'}):{status:'not-configured'},
   process.env.GEMINI_API_KEY?probe('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',{'x-goog-api-key':process.env.GEMINI_API_KEY,Accept:'application/json'}):{status:'not-configured'},
   process.env.GROQ_API_KEY?probe('https://api.groq.com/openai/v1/models',{Authorization:'Bearer '+process.env.GROQ_API_KEY,Accept:'application/json'}):{status:'not-configured'}
  ]);
  const daily=routerCounters(router.data?.data),observedAt=new Date().toISOString();
  const value={openrouter:{status:router.status,daily,observedAt},gemini:{status:gemini.status,quota:'dashboard-only'},groq:{status:groq.status,quota:'observed-on-generation'}};
  cached={time:Date.now(),value};return value
 })().finally(()=>{inflight=null});return inflight;
}
module.exports={groqSnapshot,routerCounters,quotaReport};
