import test from 'node:test';
import assert from 'node:assert/strict';

// This runs AFTER Pages deploy. It verifies the actual CDN-served files,
// not the branch checkout or the prior release. NO accounts/SMS/data writes.
const BASE='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/dev-app/';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const get=async path=>{
 const response=await fetch(BASE+path+'?verify=WORK396-'+Date.now(),{
  redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)
 });
 return {status:response.status,body:await response.text(),
  mime:response.headers.get('content-type')||''};
};
test('post-Pages: actual hosted DEV page has phone OTP form permanently disabled', {
 timeout: 105000
},async()=>{
 let last='';
 for(let attempt=1;attempt<=24;attempt++){
  try{
   const [page,ui,adapter,css,client]=await Promise.all([
    get(''),get('work391-dev.js'),get('work391/dev-auth-rest.mjs'),get('work391-dev.css'),get('work376/auth-client.mjs')
   ]);
   for(const [name,asset] of [['HTML',page],['JS',ui],['AUTH',adapter],['CSS',css],['AUTH_CLIENT',client]])
    assert.equal(asset.status,200,name+' HTTP '+asset.status);
   assert.match(page.mime,/text\/html/);
   assert.match(ui.mime,/javascript|ecmascript/);
   assert.match(adapter.mime,/javascript|ecmascript/);
   assert.match(css.mime,/text\/css/);
   assert.match(client.mime,/javascript|ecmascript/);
   assert.match(page.body,/id="phone-otp-fields" disabled/);
   assert.match(page.body,/id="phone-otp-request-form"/);
   assert.match(page.body,/id="phone-otp-confirm-form"/);
   assert.match(page.body,/실제 Supabase Auth 전화번호 변경 OTP/);
   assert.match(page.body,/<form id="signup-form" aria-disabled="true"><fieldset disabled>/);
   assert.match(ui.body,/const WORK396_PHONE_OTP_CONFIGURED=false;/);
   assert.match(ui.body,/phoneOtpEnabled:WORK396_PHONE_OTP_CONFIGURED/);
   assert.match(adapter.body,/async updateUser\(\{phone\}/);
   assert.match(adapter.body,/async verifyOtp\(\{phone,token,type\}/);
   assert.match(adapter.body,/confirmedMobileMatches\(fresh\.data\.user,phone\)/);
   assert.match(css.body,/WORK396: real provider-gated phone OTP UI/);
   assert.match(client.body,/export function confirmedMobileMatches/);
   assert.doesNotMatch(page.body,/sb_secret_|service_role|SUPABASE_SERVICE_ROLE_KEY/i);
   console.log('WORK396_CDN_LIVE_CONFIRMED',{
    attempt,status:page.status,htmlBytes:page.body.length,
    uiBytes:ui.body.length,adapterBytes:adapter.body.length,
    otpEnabled:false,realSmsSent:false});
   return;
  }catch(e){
   last=String(e);
   console.log('WORK396_CDN_PROPAGATION_PENDING',attempt,last.slice(0,230));
   if(attempt<24)await wait(3000);
  }
 }
 assert.fail('WORK396 actual public files not visible after Pages deploy: '+last);
});
