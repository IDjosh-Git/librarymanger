'use strict';
const cloud=require('../lib/library-ai-cloud.cjs');
const quota=require('../lib/library-ai-quota.cjs');
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','DELETE','POST','PATCH'].includes(req.method)) {res.setHeader('Allow','GET, DELETE, POST, PATCH');return res.status(405).json({error:'Method not allowed',code:'METHOD_NOT_ALLOWED'});}
 try{
  const member=await cloud.authenticate(req);
  if(req.query?.preferences==='1'){
   if(member.role!=='admin')return res.status(403).json({error:'Administrator access required'});
   if(req.method==='GET')return res.status(200).json({dashboard:await cloud.getDashboardPreferences(member)});
   if(req.method==='PATCH')return res.status(200).json({dashboard:await cloud.saveDashboardPreferences(member,req.body?.dashboard)});
   return res.status(405).json({error:'Method not allowed'});
  }
  if(req.query?.presets==='1'){
   if(member.role!=='admin')return res.status(403).json({error:'Administrator access required'});
   if(req.method==='GET')return res.status(200).json({presets:await cloud.getInventoryPresets(member)});
   if(req.method==='PATCH')return res.status(200).json({presets:await cloud.saveInventoryPresets(member,req.body?.presets)});
   return res.status(405).json({error:'Method not allowed'});
  }
  if(req.query?.shortcuts==='1'){
   if(!['admin','user'].includes(member.role))return res.status(403).json({error:'Library membership required'});
   if(req.method==='GET')return res.status(200).json({shortcuts:await cloud.getSearchShortcuts(member)});
   if(req.method==='PATCH')return res.status(200).json({shortcuts:await cloud.saveSearchShortcuts(member,req.body?.shortcuts)});
   return res.status(405).json({error:'Method not allowed'});
  }
  if(req.query?.diagnostics==='1'){
   if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
   return res.status(200).json(await cloud.readOnlyDiagnostics(member));
  }
  if(req.query?.quota==='1'){
   if(member.role!=='admin')return res.status(403).json({error:'Administrator access required'});
   if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
   return res.status(200).json(await quota.quotaReport());
  }
  if(req.query?.metrics==='1'){
   if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
   return res.status(200).json(await cloud.historicalMetrics(member));
  }
  if(req.method==='POST'){const thread=await cloud.createThread(member,req.body?.title);return res.status(201).json({thread,threads:await cloud.listThreads(member)});}
  const threadId=typeof req.query?.thread==='string'&&/^[0-9a-f-]{36}$/i.test(req.query.thread)?req.query.thread:null;
  if(req.query?.thread!==undefined&&!threadId)return res.status(400).json({error:'Invalid conversation ID',code:'AI_THREAD_ID'});
  if(req.method==='PATCH'){
   if(!threadId)return res.status(400).json({error:'Conversation ID required',code:'AI_THREAD_ID'});
   const thread=typeof req.body?.pinned==='boolean'?await cloud.pinThread(member,threadId,req.body.pinned):await cloud.renameThread(member,threadId,req.body?.title);
   return res.status(200).json({thread});
  }
  if(req.method==='GET'&&req.query?.export==='1'){
   if(!threadId)return res.status(400).json({error:'Conversation ID required',code:'AI_THREAD_ID'});
   return res.status(200).json(await cloud.exportThread(member,threadId));
  }
  if(req.method==='DELETE'){
   await cloud.reset(member,threadId);
   return res.status(200).json({reset:true,messages:[]});
  }
  // A signed-in member starts a persistent cloud thread automatically.
  const threads=await cloud.listThreads(member);const thread=threadId?await cloud.ensureThread(member,threadId):(threads.length?await cloud.findThread(member,threads[0].id):null);
  const messages=await cloud.messages(member,thread);
  return res.status(200).json({messages,thread,threads,cloud:true});
 }catch(err){return res.status(err.status||503).json({error:err.message||'Cloud chat is unavailable.',code:err.code||'AI_CLOUD_ERROR'});}
};
