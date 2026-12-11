'use strict';
// Vercel scheduled worker: server-only credentials; idempotent outbox delivery.
const {classifyBookBatch}=require('../lib/book-type-queue');
const BASE=process.env.SUPABASE_URL||'https://hotysnqorkqbiconjskl.supabase.co';
const key=()=>process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers=()=>({'apikey':key(),'Authorization':'Bearer '+key(),'Content-Type':'application/json'});
async function db(path,options={}){const r=await fetch(BASE+'/rest/v1/'+path,{...options,headers:{...headers(),...(options.headers||{})},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Database request failed ('+r.status+')');if(r.status===204)return null;return r.json()}
async function deliver(item){const apiKey=process.env.RESEND_API_KEY,from=process.env.NOTIFICATION_FROM_EMAIL;if(!apiKey||!from)throw Error('Email delivery is not configured');if(!item.recipient_user_id&&item.kind!=='weekly_report')throw Error('No verified recipient account');if(item.kind==='due_soon'||item.kind==='overdue')throw Error('Borrower email mapping not verified; delivery blocked to avoid notifying the wrong account');let email;if(item.kind==='weekly_report'){email=process.env.REPORT_TO_EMAIL;if(!email)throw Error('REPORT_TO_EMAIL not configured')}else{const user=await fetch(BASE+'/auth/v1/admin/users/'+encodeURIComponent(item.recipient_user_id),{headers:headers(),signal:AbortSignal.timeout(10000)});if(!user.ok)throw Error('Recipient lookup failed');const person=await user.json();email=person.email;if(!email)throw Error('Recipient has no email')}const p=item.payload||{};const subjects={due_soon:'Library book due soon',overdue:'Library book overdue',reservation_available:'Reserved library book available',weekly_report:'Library operations report',system_alert:'Library system alert'};const body=item.kind==='reservation_available'?`Your reserved book ${p.book_title||p.book_record_id||''} is now available. Contact the library to collect it.`:item.kind==='overdue'||item.kind==='due_soon'?`Book: ${p.title||'Library loan'}\nDue date: ${p.due_date||'Not specified'}\nPlease contact the library for assistance.`:JSON.stringify(p,null,2);
const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{'Authorization':'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':item.event_key},body:JSON.stringify({from,to:[email],subject:subjects[item.kind]||'Library notification',text:body}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Email provider rejected message ('+r.status+')');return r.json()}
async function runBookTypeWorker(req,res) {
 const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
 if(!token)return res.status(401).json({error:'Unauthorized'});
 const publicKey=BASE==='https://hotysnqorkqbiconjskl.supabase.co'
  ? 'sb_publishable_OL7r2hmR6n7OOWY5m-3bRw_Peft2X9q' : process.env.SUPABASE_PUBLISHABLE_KEY;
 const rpc=async (name, args={})=>{
  const response=await fetch(BASE+'/rest/v1/rpc/'+name,{
   method:'POST',
   headers:{apikey:publicKey,'Content-Type':'application/json'},
   body:JSON.stringify({p_token:token,...args}),
   signal:AbortSignal.timeout(12000)
  });
  if(!response.ok)throw Object.assign(Error(name+' failed ('+response.status+')'),{status:response.status});
  return response.json();
 };
 try{
  return res.status(200).json(await classifyBookBatch({
   list:()=>rpc('library_book_type_batch'),
   save:updates=>rpc('library_save_book_type_batch',{p_updates:updates})
  }));
 }catch(error){
  if(error.status===403)return res.status(401).json({error:'Unauthorized'});
  console.error('Book type queue failed:',error.message);
  return res.status(503).json({error:'Book type queue unavailable'});
 }
}
module.exports=async function handler(req,res){if(req.method==='POST')return runBookTypeWorker(req,res);if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});if(!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)return res.status(401).json({error:'Unauthorized'});if(!key())return res.status(503).json({error:'Server credentials not configured'});
let sent=0,failed=0;try{if(new Date().getUTCDay()===1&&process.env.REPORT_TO_EMAIL){await db('rpc/library_enqueue_daily_management_report',{method:'POST',body:JSON.stringify({})})}const items=await db('rpc/library_claim_notification_batch',{method:'POST',body:JSON.stringify({p_limit:25})});for(const item of items||[]){try{await deliver(item);await db('library_notification_outbox?id=eq.'+item.id+'&state=eq.processing',{method:'PATCH',body:JSON.stringify({state:'sent',sent_at:new Date().toISOString(),last_error:null})});sent++}catch(e){const backoff=Math.min(1440,Math.pow(2,Math.min(item.attempts+1,10))*5);await db('library_notification_outbox?id=eq.'+item.id+'&state=eq.processing',{method:'PATCH',body:JSON.stringify({state:'failed',last_error:String(e.message).slice(0,300),next_attempt_at:new Date(Date.now()+backoff*60000).toISOString()})});failed++}}// Share the existing daily Hobby cron instead of creating an unsupported third schedule.
// Process one queued recognition job after notification delivery; failures remain isolated.
let recognition={processed:0};
try {
 const worker=require('./recognition-worker');
 let workerStatus=200,workerResult={};
 const workerResponse={setHeader(){return this},status(code){workerStatus=code;return this},json(value){workerResult=value;return this}};
 await worker({method:'GET',headers:{authorization:req.headers.authorization}},workerResponse);
 recognition=workerStatus===200?workerResult:{processed:0,error:'Recognition worker unavailable'};
} catch (recognitionError) {console.error('Daily recognition worker failed:',recognitionError.message);recognition={processed:0,error:'Recognition worker unavailable'};}
return res.status(200).json({processed:sent+failed,sent,failed,recognition})}catch(e){return res.status(500).json({error:String(e.message)})}}
