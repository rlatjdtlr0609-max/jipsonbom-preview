import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createWork391DevController} from '../dev-app/work391/dev-controller.mjs';

const uid='11111111-1111-4111-8111-111111111111';
const response={authenticated:true,environment:'development',
 user_id:uid,email_verified:true,phone_verified:false,repair_intake_ready:false};
const fixture=({signInError=null,profileError=null,profile=response}={})=>{
 let authReads=0,meReads=0;
 const auth={
  async getUser(){authReads++;return {data:{user:{id:uid}},error:null};},
  async signOut(){return {error:null};}
 };
 const workflow={
  signUp:async()=>({}),
  async signIn(){if(signInError)throw Error(signInError);return {authenticated:true,user_id:uid};},
  async me(){meReads++;if(profileError)throw Error(profileError);return profile;},
  prepareIntake:()=>({submit:async()=>{throw Error('NOT_ALLOWED')}}),
  prepareCommand:()=>({submit:async()=>{throw Error('NOT_ALLOWED')}})
 };
 return {controller:createWork391DevController({workflow,auth}),reads:()=>({authReads,meReads})};
};
test('WORK398 one login performs exactly one signed user read and one protected DEV /me read',async()=>{
 const {controller,reads}=fixture();
 const result=await controller.signIn({email:'fixture@example.invalid',password:'not-a-real-password'});
 assert.equal(result.authenticated,true);
 assert.equal(result.profile.account_id,uid);
 assert.equal(result.profile.email_verified,true);
 assert.equal(result.profile.phone_verified,false);
 assert.equal(result.profile.intake_ready,false);
 assert.equal(controller.isIntakeReady(),false);
 assert.deepEqual(reads(),{authReads:1,meReads:1});
});
test('WORK398 wrong password stops before any DEV /me read',async()=>{
 const {controller,reads}=fixture({signInError:'LOGIN_FAILED'});
 await assert.rejects(controller.signIn({email:'fixture@example.invalid',password:'invalid'}),/LOGIN_FAILED/);
 assert.deepEqual(reads(),{authReads:0,meReads:0});
});
test('WORK398 transient business API failure is not misreported as bad credentials',async()=>{
 const {controller,reads}=fixture({profileError:'WORKFLOW_API_FAILED'});
 await assert.rejects(controller.signIn({email:'fixture@example.invalid',password:'synthetic'}),
  /WORK398_BUSINESS_PROFILE_UNAVAILABLE/);
 assert.deepEqual(reads(),{authReads:1,meReads:1});
 assert.equal(controller.isIntakeReady(),false);
});
test('WORK398 wrong business user ID cannot be treated as signed in',async()=>{
 const {controller}=fixture({profile:{...response,user_id:'22222222-2222-4222-8222-222222222222'}});
 await assert.rejects(controller.signIn({email:'fixture@example.invalid',password:'synthetic'}),
  /WORK391_IDENTITY_MISMATCH/);
 assert.equal(controller.isIntakeReady(),false);
});
test('WORK398 valid credentials do not bypass phone verification or cash controls',async()=>{
 const {controller}=fixture();
 const answer=await controller.signIn({email:'fixture@example.invalid',password:'synthetic'});
 assert.equal(answer.profile.phone_verified,false);
 assert.equal(controller.isIntakeReady(),false);
 await assert.rejects(controller.intake({}),/VERIFIED_EMAIL_AND_PHONE_REQUIRED/);
});
test('WORK398 page explicitly shows successful email login separately from phone verification',async()=>{
 const [html,js]=await Promise.all([
  readFile(new URL('../dev-app/index.html',import.meta.url),'utf8'),
  readFile(new URL('../dev-app/work391-dev.js',import.meta.url),'utf8')
 ]);
 assert.match(html,/id="login-state"[^>]*role="status"/);
 assert.match(js,/로그인 성공 · 이메일 인증 완료 · 휴대전화 인증 미완료/);
 assert.match(js,/showIdentity\(result\.profile\)/);
 assert.doesNotMatch(js,/selected=null;await syncMe\(\);/);
 assert.match(js,/WORK398_BUSINESS_PROFILE_UNAVAILABLE/);
});
