'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('circulation uses only atomic RPCs and does not fall back to split writes',()=>{
 const html=read('index.html');
 const lend=html.slice(html.indexOf('async function confirmLend()'),html.indexOf('function selectReturn('));
 const back=html.slice(html.indexOf('async function confirmReturn()'),html.indexOf('function clearForms('));
 assert.match(lend,/sb\.rpc\('library_lend_copy_atomic'/);
 assert.match(back,/sb\.rpc\('library_return_copy_atomic'/);
 for(const code of [lend,back]){
  assert.doesNotMatch(code,/sb\.from\(/);
  assert.match(code,/await reloadAll\(\)/);
 }
});
test('migration preserves RLS and serializes operations against the same copy',()=>{
 const sql=read('supabase/migrations/20261227031500_atomic_circulation.sql');
 assert.equal((sql.match(/security invoker/g)||[]).length,2);
 assert.equal((sql.match(/from public\.library_books where record_id=p_record_id for update/g)||[]).length,2);
 assert.match(sql,/unique index if not exists library_loans_one_active_copy_uidx/);
 assert.match(sql,/revoke execute[\s\S]*from public,anon/);
 assert.doesNotMatch(sql,/security definer/i);
});

test('admins and members can access circulation, while other roles cannot',()=>{
 const html=read('index.html'),sql=read('supabase/migrations/20261227031500_atomic_circulation.sql');
 assert.match(html,/const ADMIN_PAGES=new Set\(\[[^\]]*"lend","return"\]\)/);
 assert.match(html,/function isCirculationUser\(\)\{return memberRole==='user'\|\|memberRole==='admin'\}/);
 assert.equal((sql.match(/r\.role in \('user','admin'\)/g)||[]).length,2);
 assert.match(html,/\$\("confirmLend"\)\.addEventListener\("click",confirmLend\)/);
 assert.match(html,/\$\("confirmReturn"\)\.addEventListener\("click",confirmReturn\)/);
});
