'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const quota=require('../lib/library-ai-quota.cjs'),cloud=require('../lib/library-ai-cloud.cjs'),handler=require('../api/library-ai-history.js');
test('quota counters preserve zero and do not expose arbitrary provider data',()=>{
 const r=quota.routerCounters({label:'secret label',free_model_daily_requests:{used:50,limit:50,remaining:0,secret:'never expose'}});
 assert.deepEqual(r,{used:50,limit:50,remaining:0});assert.equal(quota.routerCounters({}),null);
 const headers=new Headers({'x-ratelimit-limit-requests':'50','x-ratelimit-remaining-requests':'0','x-ratelimit-limit-tokens':'6000','x-ratelimit-remaining-tokens':'bogus','authorization':'secret'});
 assert.deepEqual(quota.groqSnapshot({headers},0),{provider:'groq',observedAt:'1970-01-01T00:00:00.000Z',requestsPerDay:{limit:50,remaining:0},tokensPerMinute:{limit:6000,remaining:null}});
 assert.equal(quota.groqSnapshot({headers:new Headers()},0),null);
});
test('provider quota endpoint is admin-only, uses read-only key lookup and never returns credentials',async()=>{
 const auth=cloud.authenticate,fetcher=global.fetch,key=process.env.OPENROUTER_API_KEY;let calls=0;
 process.env.OPENROUTER_API_KEY='synthetic-not-a-real-key';
 global.fetch=async(url,opts)=>{calls++;assert.equal(url,'https://openrouter.ai/api/v1/key');assert.equal(opts.method,undefined);return new Response(JSON.stringify({data:{label:'private label',usage:123,free_model_daily_requests:{used:1,limit:50,remaining:49},api_key:'secret'}}),{status:200})};
 let role='user';cloud.authenticate=async()=>({role});
 async function request(method='GET'){let status,data;const res={setHeader(){},status(n){status=n;return this},json(x){data=x;return this}};await handler({method,query:{quota:'1'}},res);return {status,data}}
 try{assert.equal((await request()).status,403);assert.equal(calls,0);role='admin';assert.equal((await request('POST')).status,405);assert.equal(calls,0);const r=await request();assert.equal(r.status,200);assert.equal(r.data.openrouter.daily.remaining,49);assert(!JSON.stringify(r.data).includes('secret'));assert(!JSON.stringify(r.data).includes('private label'));await request();assert.equal(calls,1)}finally{cloud.authenticate=auth;global.fetch=fetcher;if(key===undefined)delete process.env.OPENROUTER_API_KEY;else process.env.OPENROUTER_API_KEY=key}
});
