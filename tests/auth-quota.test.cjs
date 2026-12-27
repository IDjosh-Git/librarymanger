'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const h=fs.readFileSync('index.html','utf8');
const start=h.indexOf('function isBackendQuotaError(e)'),end=h.indexOf('let adminDirectoryRows=',start);
const ctx={};vm.runInNewContext(h.slice(start,end),ctx);
test('quota restriction is mapped to a friendly message without claiming sign-in success',()=>{
 for(const error of [{status:402},{code:'exceed_cached_egress_quota'},{message:'Service for this project is restricted due to the following violations: exceed_cached_egress_quota.'}]){
  assert.equal(ctx.isBackendQuotaError(error),true);
  assert.match(ctx.authError(error),/hosting bandwidth allowance/);
  assert.doesNotMatch(ctx.authError(error),/exceed_cached_egress_quota|upgrade their plan/);
 }
 assert.equal(ctx.isBackendQuotaError({status:400,message:'Invalid login credentials'}),false);
 assert.equal(ctx.authError({message:'Invalid login credentials'}),'Invalid login credentials');
 assert.match(ctx.authError({code:'email_not_confirmed'}),/not yet been confirmed/);
});
