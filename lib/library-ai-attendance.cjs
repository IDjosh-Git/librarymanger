'use strict';
const cloud=require('./library-ai-cloud.cjs');
// Count only the authenticated administrator's RLS-visible records. Never fetch visitor names, email addresses or notes.
function requested(question){return /\b(?:how many|count|total|number|statistics|summary)\b/i.test(question)&&/\b(?:visits|visitors|attendance|check.ins|check.outs)\b/i.test(question)&&!/\b(?:name|email|who|individual|list|unique|distinct)\b/i.test(question);}
async function totals(member,now=new Date()){
 if(member.role!=='admin')throw Object.assign(new Error('Administrator access required'),{status:403});
 const end=now.toISOString(),start=new Date(now.getTime()-7*86400000).toISOString();
 async function count(extra=''){
  const query='?select=id&checked_in_at=gte.'+encodeURIComponent(start)+'&checked_in_at=lte.'+encodeURIComponent(end)+extra;
  const response=await fetch(member.url+'/rest/v1/library_daily_visits'+query,{headers:{apikey:member.key,Authorization:'Bearer '+member.token,Prefer:'count=exact',Range:'0-0'},signal:AbortSignal.timeout(8000),cache:'no-store'});
  if(!response.ok)throw Error('Visit count unavailable');
  const raw=response.headers.get('content-range')?.split('/').pop();
  if(!/^\d+$/.test(raw||'')||!Number.isSafeInteger(Number(raw)))throw Error('Unverified visit count');
  return Number(raw);
 }
 const [visits,completed]=await Promise.all([count(),count('&completed=eq.true')]);
 return {visits,completed,start,end};
}
module.exports={requested,totals};
