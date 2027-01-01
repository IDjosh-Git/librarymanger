'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const metrics=require('../assets/dashboard-metrics.js');
const cloud=require('../lib/library-ai-cloud.cjs');
const handler=require('../api/library-ai-history.js');
test('reporting periods and daily additions preserve snapshot totals',()=>{const books=[{created_at:'2026-12-01'},{created_at:'2026-12-30'},{created_at:'invalid'}];const loans=[{date_borrowed:'2026-12-15'}];const m=metrics.calculate(books,loans,'2026-12-31',[],30);assert.equal(m.trend.length,30);assert.equal(m.growth.reduce((n,d)=>n+d.added,0),1);assert.equal(m.trend.reduce((n,d)=>n+d.borrowed,0),1);assert.equal(m.totalCopies,3);assert.equal(metrics.calculate(books,loans,'2026-12-31',[],99).trend.length,7)});
test('rename and export are authenticated, scoped to member, and malformed IDs never delete',async()=>{
 const original=global.fetch,member={id:'11111111-1111-4111-8111-111111111111',token:'fixture',url:'https://fixture.supabase.co',key:'fixture'},id='22222222-2222-4222-8222-222222222222';const calls=[];
 global.fetch=async(url,opts)=>{calls.push({url,opts});return new Response(JSON.stringify(url.includes('library_manager_ai_conversations')?[{id,user_id:member.id,title:'Renamed'}]:[{id:'msg',role:'user',content:'sample'}]),{status:200})};
 try{await assert.rejects(()=>cloud.renameThread(member,id,' '),e=>e.status===400);
  await cloud.renameThread(member,id,'Renamed');assert.match(calls[0].url,/user_id=eq\.11111111/);assert.equal(calls[0].opts.method,'PATCH');
  const x=await cloud.exportThread(member,id);assert.equal(x.messages.length,1);assert.equal(x.truncated,false);assert.match(calls.at(-1).url,/user_id=eq\.11111111/);
  const auth=cloud.authenticate;cloud.authenticate=async()=>member;
  try{let status;const res={setHeader(){},status(n){status=n;return this},json(){return this}};const n=calls.length;await handler({method:'DELETE',query:{thread:'bad'}},res);assert.equal(status,400);assert.equal(calls.length,n)}finally{cloud.authenticate=auth}
 }finally{global.fetch=original}
});
