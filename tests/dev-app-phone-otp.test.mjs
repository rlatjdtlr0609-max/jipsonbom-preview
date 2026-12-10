import test from 'node:test';
import assert from 'node:assert/strict';
import {createWork391Auth} from '../dev-app/work391/dev-auth-rest.mjs';
import {requestPhoneVerification,confirmPhoneVerification} from '../dev-app/work376/auth-client.mjs';

const USER='11111111-1111-4111-8111-111111111111';
const OTHER='22222222-2222-4222-8222-222222222222';
const PHONE='+821012345678';
const JWT='synthetic.jwt.token';
const EMAIL='verified@example.com';
const sess=()=>({access_token:JWT,refresh_token:'synthetic-refresh-1234567890',
 expires_in:3600,user:{id:USER}});
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,
 headers:{'content-type':'application/json'}});
function server({changeUserId=USER,phoneVerified=true,verifySuccess=true}={}){
 const calls=[];
 const transport=async(url,req)=>{
  calls.push({path:url.split('/auth/v1')[1],method:req.method,
   auth:req.headers.authorization||null,
   body:req.body?JSON.parse(req.body):null});
  if(url.includes('/token?grant_type=password'))return json(sess());
  if(url.endsWith('/user')&&req.method==='PUT')
   return json({id:changeUserId,phone_change:PHONE});
  if(url.endsWith('/verify')&&req.method==='POST')
   return json(verifySuccess?{user:{id:changeUserId}}:{error:'invalid_otp'},verifySuccess?200:400);
  if(url.endsWith('/user')&&req.method==='GET')
   return json({id:USER,phone:phoneVerified?PHONE:null,
    phone_confirmed_at:phoneVerified?'2026-12-10T01:00:00Z':null,
    email_confirmed_at:'2026-12-10T00:00:00Z'});
  throw Error('INVALID_AUTH_ROUTE');
 };
 return {auth:createWork391Auth({transport}).auth,calls};
}
test('WORK396: no logged-in actor cannot request a real phone change',async()=>{
 const {auth,calls}=server();
 const r=await auth.updateUser({phone:PHONE});
 assert.ok(r.error);
 assert.equal(calls.length,0);
});
test('WORK396: user-driven phone update sends only signed user PUT with E164 number',async()=>{
 const x=server();
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const updated=await x.auth.updateUser({phone:PHONE});
 assert.equal(updated.error,null);
 assert.equal(updated.data.user.id,USER);
 assert.equal(x.calls.filter(c=>c.method==='PUT').length,1);
 const req=x.calls.find(c=>c.method==='PUT');
 assert.equal(req.path,'/user');
 assert.deepEqual(req.body,{phone:PHONE});
 assert.equal(req.auth,'Bearer '+JWT);
});
test('WORK396: malformed phone cannot reach remote GoTrue',async()=>{
 const x=server();
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const before=x.calls.length;
 for(const phone of ['01012345678','+82101234','+8210123456789',
  '+82101234567a','+821112345678']){
  assert.ok((await x.auth.updateUser({phone})).error);
 }
 assert.equal(x.calls.length,before);
});
test('WORK396: phone_change OTP verifies signed actor AND fresh confirmed user',async()=>{
 const x=server();
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const answer=await x.auth.verifyOtp({phone:PHONE,token:'123456',type:'phone_change'});
 assert.equal(answer.error,null);
 assert.equal(answer.data.user.id,USER);
 assert.equal(answer.data.user.phone,PHONE);
 assert.ok(answer.data.user.phone_confirmed_at);
 const req=x.calls.find(c=>c.path==='/verify');
 assert.equal(req.auth,'Bearer '+JWT);
 assert.deepEqual(req.body,{phone:PHONE,token:'123456',type:'phone_change'});
 assert.equal(x.calls.filter(c=>c.path==='/user'&&c.method==='GET').length,1);
});
test('WORK396: 200 OTP without fresh phone_confirmed_at is NOT verified',async()=>{
 const x=server({phoneVerified:false});
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const result=await x.auth.verifyOtp({phone:PHONE,token:'123456',type:'phone_change'});
 assert.ok(result.error);
});
test('WORK396: OTP response from another account is rejected and clears memory',async()=>{
 const x=server({changeUserId:OTHER});
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const result=await x.auth.verifyOtp({phone:PHONE,token:'123456',type:'phone_change'});
 assert.ok(result.error);
 assert.equal((await x.auth.getSession()).data.session,null);
});
test('WORK396: incorrect OTP, type, or number never count as verified',async()=>{
 const x=server({verifySuccess:false});
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 for(const params of [
  {phone:PHONE,token:'11111',type:'phone_change'},
  {phone:PHONE,token:'123456',type:'sms'},
  {phone:'+821212345678',token:'123456',type:'phone_change'}
 ]){
  assert.ok((await x.auth.verifyOtp(params)).error);
 }
 const before=x.calls.length;
 assert.ok((await x.auth.verifyOtp({phone:PHONE,token:'123456',
  type:'phone_change'})).error);
 assert.equal(x.calls.length,before+1);
});
test('WORK396: WORK376 default configuration refuses sending SMS entirely',async()=>{
 const x=server();
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const before=x.calls.length;
 await assert.rejects(
  requestPhoneVerification({auth:x.auth,phone:'01012345678',
   smsConfigured:false,userInitiated:true}),/PHONE_OTP_PROVIDER_NOT_CONFIGURED/);
 assert.equal(x.calls.length,before);
});
test('WORK396: even with provider approved, no implicit SMS without user click',async()=>{
 const x=server();
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const before=x.calls.length;
 await assert.rejects(
  requestPhoneVerification({auth:x.auth,phone:'01012345678',
   smsConfigured:true,userInitiated:false}),/PHONE_OTP_EXPLICIT_CONSENT_REQUIRED/);
 assert.equal(x.calls.length,before);
});
test('WORK396: verified WORK376 workflow requires explicit gate and server identity',async()=>{
 const x=server();
 await x.auth.signInWithPassword({email:EMAIL,password:'synthetic'});
 const request=await requestPhoneVerification({auth:x.auth,
  phone:'01012345678',smsConfigured:true,userInitiated:true});
 assert.equal(request.status,'PHONE_OTP_REQUESTED');
 assert.equal(request.verified,false);
 const result=await confirmPhoneVerification({auth:x.auth,phone:'01012345678',
  otp:'123456',smsConfigured:true});
 assert.equal(result.status,'PHONE_VERIFIED');
 assert.equal(result.verified,true);
});
