'use strict';
/* Authenticated Library Manager AI persistence. Every database request uses the
   verified member's the library service JWT, so Postgres RLS remains the access boundary.
   No service-role credential or browser chat-history fallback is used. */
const PROJECT_URL = 'https://hotysnqorkqbiconjskl.supabase.co';
const PROJECT_PUBLISHABLE_KEY = 'sb_publishable_OL7r2hmR6n7OOWY5m-3bRw_Peft2X9q';
const MAX_MESSAGES = 60;
function failure(message, status = 500, code = 'AI_CLOUD_ERROR') {
 return Object.assign(new Error(message), {status, code});
}
function settings(){
 const url=String(process.env.SUPABASE_URL||PROJECT_URL).replace(/\/+$/,'');
 const key=String(process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||PROJECT_PUBLISHABLE_KEY);
 if(!/^https:\/\/[^/]+\.supabase\.co$/.test(url) || !key)throw failure('The library assistant is unavailable.',503,'AI_CLOUD_UNAVAILABLE');
 return {url,key};
}
function bearer(req){
 const raw=req.headers?.authorization;
 const match=typeof raw==='string' ? /^Bearer\s+([^\s]+)$/i.exec(raw.trim()) : null;
 if(!match || match[1].length>6000)throw failure('Sign in to Library Manager to use the library assistant.',401,'AUTH_REQUIRED');
 return match[1];
}
async function networkJson(url, opts){
 let response;
 try {response=await fetch(url,{...opts,signal:AbortSignal.timeout(12000),cache:'no-store'});}
 catch {throw failure('The library connection is temporarily unavailable. Your conversation has not been saved.',503,'AI_CLOUD_UNAVAILABLE');}
 const data=await response.json().catch(()=>null);
 if(!response.ok){
  // Detailed PostgREST diagnostics stay on the server; browser errors are generic.
  console.error('Library Assistant the library service error', {status:response.status, code:data?.code||null, message:String(data?.message||'').slice(0,180), endpoint:new URL(url).pathname});
  if(response.status===401||response.status===403)throw failure('Your library session has expired or access is not permitted. Sign in again.',401,'AUTH_REQUIRED');
  throw failure('Your conversation could not be saved or retrieved. Please try again.',503,'AI_CLOUD_ERROR');
 }
 return data;
}
async function authenticate(req){
 const token=bearer(req),{url,key}=settings();
 const baseHeaders={apikey:key,Authorization:'Bearer '+token};
 const auth=await networkJson(url+'/auth/v1/user',{headers:baseHeaders});
 if(!auth?.id || auth.is_anonymous===true)throw failure('Please sign in with a permanent Library Manager account.',401,'AUTH_REQUIRED');
 const role=await networkJson(url+'/rest/v1/library_member_roles?select=role&user_id=eq.'+encodeURIComponent(auth.id)+'&limit=1',{headers:baseHeaders});
 if(!Array.isArray(role)||!['admin','user'].includes(role[0]?.role))throw failure('Only authorized Library Manager members can use the assistant.',403,'LIBRARY_MEMBER_REQUIRED');
 return {id:auth.id,role:role[0].role,token,url,key};
}
async function rest(member, table, {method='GET',query='',body,prefer='return=representation'}={}){
 const headers={apikey:member.key,Authorization:'Bearer '+member.token,Accept:'application/json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(prefer)headers.Prefer=prefer;
 return networkJson(member.url+'/rest/v1/'+table+query,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
}
async function findThread(member,threadId=null){
 const filter=threadId?'&id=eq.'+encodeURIComponent(threadId):'';
 const items=await rest(member,'library_manager_ai_conversations',{query:'?select=id,user_id,title&user_id=eq.'+member.id+filter+'&order=created_at.desc&limit=1'});
 return items?.[0]||null;
}
async function ensureThread(member,threadId=null,fresh=false){
 const existing=fresh?null:await findThread(member,threadId);if(existing)return existing;
 if(threadId)throw failure('Conversation not found or access denied.',404,'AI_THREAD_NOT_FOUND');
 try{
  const inserted=await rest(member,'library_manager_ai_conversations',{method:'POST',body:{user_id:member.id}});
  if(inserted?.[0]?.id)return inserted[0];
 }catch(e){ // A second signed-in device may have inserted the unique thread concurrently.
  const concurrent=fresh?null:await findThread(member);if(concurrent)return concurrent;
  throw e;
 }
 const concurrent=fresh?null:await findThread(member);if(concurrent)return concurrent;
 throw failure('Could not initialize cloud conversation.',503);
}
async function messages(member, thread, limit=MAX_MESSAGES){
 if(!thread)return [];
 const arr=await rest(member,'library_manager_ai_messages',{query:'?select=id,role,content,mode,sources,created_at&conversation_id=eq.'+thread.id+'&order=message_sequence.desc&limit='+Math.min(Math.max(limit,1),MAX_MESSAGES)});
 return (arr||[]).reverse();
}
// Save one message at a time. PostgREST bulk JSON inserts reject mixed object
// keys with PGRST102, which previously broke all chat-saving attempts.
// Each write is confirmed by Supabase before advancing the conversation.
async function insertMessage(member, thread, role, content, {mode=null,sources=[]}={}){
 const body={conversation_id:thread.id,user_id:member.id,role,content:String(content||'').slice(0,12000),mode,sources:Array.isArray(sources)?sources.slice(0,6):[]};
 const inserted=await rest(member,'library_manager_ai_messages',{method:'POST',body});
 if(!Array.isArray(inserted)||inserted.length!==1||!inserted[0]?.id)throw failure('Your message could not be confirmed as saved.',503,'AI_CLOUD_ERROR');
 return inserted[0];
}
function conversationTitle(question){
 const text=String(question||'').replace(/\s+/g,' ').trim().replace(/^[\s.,!?;:]+|[\s.,!?;:]+$/g,'');
 if(!text)return 'Untitled chat';
 const limit=65;
 if(text.length<=limit)return text;
 const clipped=text.slice(0,limit+1);const boundary=clipped.lastIndexOf(' ');
 return (boundary>=Math.floor(limit*.6)?clipped.slice(0,boundary):text.slice(0,limit)).trim()+'…';
}
async function insertUserMessage(member,thread,question){
 const message=await insertMessage(member,thread,'user',question);
 if(!thread.title||/^new conversation$/i.test(thread.title.trim())){
  try{
   const title=conversationTitle(question);
   const rows=await rest(member,'library_manager_ai_conversations',{method:'PATCH',query:'?id=eq.'+encodeURIComponent(thread.id)+'&user_id=eq.'+member.id,body:{title}});
   if(rows?.[0]?.id)thread.title=title;
  }catch(_){/* The message is safely saved; naming must never fail the conversation. */}
 }
 return message;
}
async function insertAssistantMessage(member,thread,answer){return insertMessage(member,thread,'assistant',answer.reply,{mode:answer.mode||null,sources:answer.sources});}
async function listThreads(member){
 const threads=await rest(member,'library_manager_ai_conversations',{query:'?select=id,title,created_at,pinned&user_id=eq.'+member.id+'&order=pinned.desc,created_at.desc&limit=50'});
 if(!threads?.length)return [];
 const ids=threads.map(t=>t.id).filter(Boolean);
 const messages=await rest(member,'library_manager_ai_messages',{query:'?select=conversation_id,content,created_at&user_id=eq.'+member.id+'&role=eq.user&conversation_id=in.('+ids.join(',')+')&order=created_at.asc&limit=1000'});
 const first=new Map();for(const m of messages||[])if(!first.has(m.conversation_id))first.set(m.conversation_id,m.content);
 return threads.filter(t=>first.has(t.id)).map(t=>({...t,title:(!t.title||/^new conversation$/i.test(t.title.trim()))?conversationTitle(first.get(t.id)):t.title}));
}
async function createThread(member,title='New conversation'){
 const rows=await rest(member,'library_manager_ai_conversations',{method:'POST',body:{user_id:member.id,title:String(title||'New conversation').slice(0,80)}});
 if(!rows?.[0]?.id)throw failure('Unable to create conversation.',503);
 return rows[0];
}
async function renameThread(member,threadId,title){
 const value=typeof title==='string'?title.replace(/\s+/g,' ').trim():'';
 if(!value||value.length>80)throw failure('Enter a conversation name of 1–80 characters.',400,'AI_THREAD_TITLE');
 const rows=await rest(member,'library_manager_ai_conversations',{method:'PATCH',query:'?id=eq.'+encodeURIComponent(threadId)+'&user_id=eq.'+encodeURIComponent(member.id),body:{title:value}});
 if(!rows?.[0]?.id)throw failure('Conversation not found or access denied.',404,'AI_THREAD_NOT_FOUND');
 return rows[0];
}
async function pinThread(member,threadId,pinned){
 if(typeof pinned!=='boolean')throw failure('Invalid pin value.',400,'AI_THREAD_PIN');
 const rows=await rest(member,'library_manager_ai_conversations',{method:'PATCH',query:'?id=eq.'+encodeURIComponent(threadId)+'&user_id=eq.'+encodeURIComponent(member.id),body:{pinned}});
 if(!rows?.[0]?.id)throw failure('Conversation not found or access denied.',404,'AI_THREAD_NOT_FOUND');return rows[0];
}
function normalizedDashboard(value){const p=value&&typeof value==='object'?value:{};return {days:[7,14,30].includes(Number(p.days))?Number(p.days):7,growth:p.growth!==false,activity:p.activity!==false,insights:p.insights!==false}}
async function getDashboardPreferences(member){const rows=await rest(member,'library_manager_preferences',{query:'?select=dashboard&user_id=eq.'+member.id+'&limit=1'});return rows?.[0]?normalizedDashboard(rows[0].dashboard):null}
async function saveDashboardPreferences(member,p){if(member.role!=='admin')throw failure('Administrator access required.',403);const dashboard=normalizedDashboard(p);await rest(member,'library_manager_preferences',{method:'POST',query:'?on_conflict=user_id',prefer:'resolution=merge-duplicates,return=minimal',body:{user_id:member.id,dashboard}});return dashboard}
const searchStudio=require('../assets/search-studio.js');
async function getInventoryPresets(member){if(member.role!=='admin')throw failure('Administrator access required.',403);const rows=await rest(member,'library_manager_preferences',{query:'?select=inventory_presets&user_id=eq.'+member.id+'&limit=1'});return searchStudio.presets(rows?.[0]?.inventory_presets)}
async function saveInventoryPresets(member,value){if(member.role!=='admin')throw failure('Administrator access required.',403);if(!Array.isArray(value)||value.length>8||value.some(p=>!searchStudio.canSave(p?.filters)))throw failure('Invalid or oversized saved filters.',400);const presets=searchStudio.presets(value);if(presets.length!==value.length||new Set(presets.map(p=>p.id)).size!==presets.length)throw failure('Invalid saved filter names or identifiers.',400);if(Buffer.byteLength(JSON.stringify(presets),'utf8')>30000)throw failure('Saved filter selection is too large.',400);await rest(member,'library_manager_preferences',{method:'POST',query:'?on_conflict=user_id',prefer:'resolution=merge-duplicates,missing=default,return=minimal',body:{user_id:member.id,inventory_presets:presets}});return presets}
async function getSearchShortcuts(member){const rows=await rest(member,'library_manager_preferences',{query:'?select=search_shortcuts&user_id=eq.'+member.id+'&limit=1'});return rows?.[0]?.search_shortcuts==null?null:searchStudio.shortcuts(rows[0].search_shortcuts,member.role)}
async function saveSearchShortcuts(member,value){const shortcuts=searchStudio.shortcuts(value,member.role);await rest(member,'library_manager_preferences',{method:'POST',query:'?on_conflict=user_id',prefer:'resolution=merge-duplicates,missing=default,return=minimal',body:{user_id:member.id,search_shortcuts:shortcuts}});return shortcuts}
async function storeMetrics(member,status,performance,usage){
 const limit=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:null;
 const payload={user_id:member.id,status,mode:typeof performance.mode==='string'?performance.mode.slice(0,64):null,elapsed_ms:limit(performance.elapsedMs,180000)??180000,first_delta_ms:limit(performance.firstDeltaMs,180000),attempts:limit(performance.providerAttempts,20)??0,total_tokens:limit(usage?.totalTokens,10000000)};
 try{const response=await fetch(member.url+'/rest/v1/library_manager_ai_metrics',{method:'POST',headers:{apikey:member.key,Authorization:'Bearer '+member.token,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(payload),signal:AbortSignal.timeout(1800)});if(response.ok)return true;console.warn('library-ai-metrics-write-failed',{status:response.status});}catch{console.warn('library-ai-metrics-write-failed',{status:'connection'});}return false;
}
async function readOnlyDiagnostics(member){
 const checks=[['preferences',()=>rest(member,'library_manager_preferences',{query:'?select=user_id&user_id=eq.'+member.id+'&limit=1'})],['conversations',()=>rest(member,'library_manager_ai_conversations',{query:'?select=id&user_id=eq.'+member.id+'&limit=1'})],['metrics',()=>rest(member,'library_manager_ai_metrics',{query:'?select=id&user_id=eq.'+member.id+'&limit=1'})]];
 const results=await Promise.all(checks.map(async([name,run])=>{try{const data=await run();return {name,passed:Array.isArray(data)}}catch{return {name,passed:false}}}));
 return {authenticated:true,role:member.role,checkedAt:new Date().toISOString(),checks:results};
}
async function historicalMetrics(member){
 const since=new Date(Date.now()-30*86400000).toISOString();
 const rows=await rest(member,'library_manager_ai_metrics',{query:'?select=status,mode,elapsed_ms,first_delta_ms,attempts,total_tokens&user_id=eq.'+member.id+'&created_at=gte.'+encodeURIComponent(since)+'&order=created_at.desc&limit=500'});
 const completed=(rows||[]).filter(x=>x.status===200),times=completed.map(x=>x.elapsed_ms).sort((a,b)=>a-b),tokens=completed.filter(x=>Number.isSafeInteger(x.total_tokens));
 const routes={};for(const row of completed){const key=['gemini','openrouter','groq','app-help','inventory','inventory-research','live-catalogue','attendance-summary'].includes(row.mode)?row.mode:'other';routes[key]=(routes[key]||0)+1;}
 return {routes,count:rows?.length||0,completed:completed.length,failed:(rows?.length||0)-completed.length,p95Ms:times.length?times[Math.ceil(times.length*.95)-1]:null,tokens:tokens.length?tokens.reduce((n,x)=>n+x.total_tokens,0):null,tokenSamples:tokens.length,capped:rows?.length===500};
}
async function exportThread(member,threadId){
 const thread=await ensureThread(member,threadId),all=[],limit=100,max=1000;let bytes=0;
 for(let offset=0;offset<=max;offset+=limit){
  const rows=await rest(member,'library_manager_ai_messages',{query:'?select=id,role,content,mode,sources,created_at&conversation_id=eq.'+encodeURIComponent(thread.id)+'&user_id=eq.'+encodeURIComponent(member.id)+'&order=message_sequence.asc&limit='+limit+'&offset='+offset});
  if(!Array.isArray(rows))throw failure('Conversation export unavailable.',503);
  if(offset===max)return {thread,messages:all,truncated:rows.length>0};
  for(const row of rows){const size=Buffer.byteLength(JSON.stringify(row),'utf8')+1;if(bytes+size>2*1024*1024)return {thread,messages:all,truncated:true};all.push(row);bytes+=size;}
  if(rows.length<limit)return {thread,messages:all,truncated:false};
 }
}
async function reset(member,threadId=null){
 await rest(member,'library_manager_ai_conversations',{method:'DELETE',query:'?user_id=eq.'+member.id+(threadId?'&id=eq.'+encodeURIComponent(threadId):''),prefer:'return=minimal'});
}
async function knowledge(member){
 return rest(member,'library_manager_ai_knowledge',{query:'?select=slug,title,answer,keywords,sort_order&enabled=eq.true&order=sort_order.asc&limit=120'});
}
function matchKnowledge(question,entries,max=4){
 const q=String(question||'').toLowerCase();
 const tokens=[...new Set(q.match(/[a-z0-9]{3,}/g)||[])].filter(x=>!['the','and','how','what','does','for','can','you','with','this','that','our','please','will','who','where','have','use','using','about','want','from','when'].includes(x));
 return (Array.isArray(entries)?entries:[]).map(entry=>{
  const title=String(entry.title||'').toLowerCase(),slug=String(entry.slug||'').replace(/-/g,' '),terms=Array.isArray(entry.keywords)?entry.keywords.map(x=>String(x).toLowerCase()):[],answer=String(entry.answer||'').toLowerCase();
  let score=0;
  for(const token of tokens){if(title.includes(token))score+=3;if(slug.includes(token))score+=3;if(terms.some(t=>t===token||t.startsWith(token)))score+=4;if(answer.includes(token))score+=0.4;}
  if(q.includes(title)&&title.length>8)score+=8;
  return {entry,score};
 }).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score).slice(0,max).map(x=>({...x.entry,score:x.score}));
}
module.exports={authenticate,rest,findThread,ensureThread,messages,insertUserMessage,insertAssistantMessage,reset,listThreads,createThread,renameThread,pinThread,getDashboardPreferences,saveDashboardPreferences,getInventoryPresets,saveInventoryPresets,getSearchShortcuts,saveSearchShortcuts,storeMetrics,readOnlyDiagnostics,historicalMetrics,exportThread,knowledge,matchKnowledge,failure};
