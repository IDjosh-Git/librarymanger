'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../api/book-chat.js'),'utf8');
const routing=require('../lib/library-ai-routing.cjs');

async function exercise(scenario,role='user'){
 const requests=[],events=[],writes=[],logs=[],headers={},metrics=[];
 let status=200,body,ended=false,close,externalLookups=0;
 const cloud={storeMetrics:async(_,status,performance,usage)=>{metrics.push({status,performance,usage});return true},authenticate:async()=>({id:'fixture',role}),ensureThread:async()=>({id:'fixture-thread'}),messages:async()=>[],knowledge:async()=>[],matchKnowledge:()=>[],insertUserMessage:async()=>writes.push('user'),insertAssistantMessage:async(_,__,answer)=>writes.push(answer.reply)};
 const modules={
  '../lib/library-ai-cloud.cjs':cloud,
  '../lib/library-ai-context.cjs':{APP_CAPABILITIES:'Fixture',referencesWeekly:()=>scenario==='weekly',loadSpotlight:async()=>({book:{title:'Fixture'}}),directWeeklyQuestion:()=>true,answerWeekly:()=> 'Featured: Fixture'},
  '../lib/library-ai-inventory.cjs':{shouldLookUp:()=>scenario==='inventory',lookup:async()=>({status:'found',book:{title:'Fixture'}}),directQuestion:()=>true,answer:()=> 'Available copies: 2'},
  '../lib/library-ai-research.cjs':{lookup:async()=>{externalLookups++;return {records:[],checked:true}},summary:()=>[],text:()=>''},
  '../lib/library-ai-routing.cjs':routing,
  '../lib/library-ai-attendance.cjs':{requested:()=>scenario==='attendance'},'../lib/library-ai-quota.cjs':require('../lib/library-ai-quota.cjs')
 };
 const fetch=async(url,opts)=>{
  const provider=url.includes('groq.com')?'groq':url.includes('googleapis.com')?'gemini':'openrouter';
  const stream=url.includes('streamGenerateContent')||JSON.parse(opts.body).stream===true;
  requests.push({provider,stream});
  if(scenario==='quota'||(scenario==='failover'&&provider==='groq'))return {ok:false,status:429};
  const chunks=provider==='gemini'?[{candidates:[{content:{parts:[{text:'Fixture '}]}}]},{candidates:[{content:{parts:[{text:'reply'}]},finishReason:'STOP'}]}]:[{choices:[{delta:{content:'Fixture '}}]},{choices:[{delta:{content:'reply'},finish_reason:'stop'}]}];
  return {ok:true,headers:new Headers({'x-ratelimit-limit-requests':'50','x-ratelimit-remaining-requests':'49'}),json:async()=>({choices:[{message:{content:'Fixture reply'}}]}),body:(async function*(){
   for(const chunk of chunks){
    yield Buffer.from('data: '+JSON.stringify(chunk)+'\n\n');
    if(scenario==='cancel'){close();if(opts.signal.aborted)throw Error('cancelled');}
    if(scenario==='partial'&&provider==='groq')throw Error('interrupted');
   }
  })()};
 };
 const module={exports:{}};
 vm.runInNewContext(source,{module,require:k=>{if(!Object.hasOwn(modules,k))throw Error('Unexpected dependency');return modules[k]},process:{env:{GROQ_API_KEY:'fixture',GEMINI_API_KEY:'fixture',OPENROUTER_API_KEY:'fixture'}},fetch,AbortController,AbortSignal,URL,console:{info:(...args)=>logs.push(args)}});
 const res={setHeader:(key,value)=>headers[key]=value,on:(type,fn)=>{if(type==='close')close=fn},get writableEnded(){return ended},write:line=>events.push(JSON.parse(line)),end:()=>{ended=true},status:code=>{status=code;return res},json:value=>{body=value;ended=true;return res}};
 await module.exports({method:'POST',headers:{},body:{question:'Explain photosynthesis',stream:true}},res);
 return {requests,events,writes,logs,headers,status,body,externalLookups,metrics};
}
test('general question streams deltas then final only after saved reply',async()=>{
 const r=await exercise('success');
 assert.deepEqual(r.requests,[{provider:'groq',stream:true}]);
 assert.deepEqual(r.events.map(x=>x.type),['delta','delta','final']);
 assert.deepEqual(r.writes,['user','Fixture reply']);
 assert.equal(r.events.at(-1).data.cloud,true);
 assert.equal(r.events.at(-1).data.reply,'Fixture reply');assert.equal(r.metrics.length,1);assert.equal(r.metrics[0].status,200);assert.equal(r.metrics[0].performance.providerAttempts,1);
 assert.match(r.headers['Content-Type'],/ndjson/);
 const timing=JSON.parse(r.logs.find(x=>x[0]==='library-ai-response')[1]);
 assert.equal(timing.providerAttempts,1);assert.equal(timing.streamed,true);assert.ok(Number.isFinite(timing.firstDeltaMs));
});
test('provider failure before first delta does not open the response prematurely',async()=>{
 const r=await exercise('failover');assert.deepEqual(r.requests.map(x=>x.provider),['groq','gemini']);assert.deepEqual(r.events.map(x=>x.type),['delta','delta','final']);
});
test('partial failed answer resets before the successful provider streams',async()=>{
 const r=await exercise('partial');assert.deepEqual(r.events.map(x=>x.type),['delta','reset','delta','delta','final']);assert.deepEqual(r.writes,['user','Fixture reply']);
});
test('client disconnect cancels provider and does not save a partial assistant answer',async()=>{
 const r=await exercise('cancel');assert.equal(r.requests.length,1);assert.deepEqual(r.events.map(x=>x.type),['delta']);assert.deepEqual(r.writes,['user']);
});
test('exhausted quota preserves HTTP 429 before any streamed content',async()=>{
 const r=await exercise('quota');assert.equal(r.requests.length,3);assert.equal(r.status,429);assert.equal(r.body.code,'AI_QUOTA_LIMIT');assert.deepEqual(r.events,[]);assert.deepEqual(r.writes,['user']);
});
test('direct catalogue, featured book and unauthorized attendance requests never call providers',async()=>{
 for(const scenario of ['inventory','weekly','attendance']){const r=await exercise(scenario);assert.equal(r.status,200);assert.equal(r.requests.length,0);assert.equal(r.externalLookups,0);assert.equal(r.writes.length,2);}
});

test('recorded metrics are confirmed and Groq headers are administrator-only',async()=>{const user=await exercise('success');assert.equal(user.events.at(-1).data.observedQuota,undefined);assert.equal(user.events.at(-1).data.metricsRecorded,true);const admin=await exercise('success','admin');assert.equal(admin.events.at(-1).data.observedQuota.requestsPerDay.remaining,49)});
