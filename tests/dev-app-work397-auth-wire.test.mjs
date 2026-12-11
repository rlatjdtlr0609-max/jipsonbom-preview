import test from 'node:test';
import assert from 'node:assert/strict';
import {createWork391Auth} from '../dev-app/work391/dev-auth-rest.mjs';
import {registerMember,confirmPhoneVerification} from '../dev-app/work376/auth-client.mjs';

const id='10000000-0000-4000-8000-000000000001';
const other='20000000-0000-4000-8000-000000000002';
const credentials={email:'user@example.invalid',password:'fixture-only-password'};
const session=(uid=id)=>({user:{id:uid},access_token:'unit.test.session',refresh_token:'unit-test-refresh',expires_in:40});
const make=(reply,now=()=>0)=>createWork391Auth({transport:async(url,init)=>Response.json(await reply(new URL(url),init)),now}).auth;

test('unconfirmed GoTrue signup returns a bare user and creates no session',async()=>{
 const auth=make(()=>({id,email_confirmed_at:null}));
 const result=await registerMember({auth,...credentials});
 assert.equal(result.next_step,'CONFIRM_EMAIL_FIRST');
 assert.equal((await auth.getSession()).data.session,null);
});
test('raw signup token envelope returns its own user and session',async()=>{
 const auth=make(()=>session());
 const result=await registerMember({auth,...credentials});
 assert.equal(result.authenticated,true);
 assert.equal((await auth.getSession()).data.session.user.id,id);
});
test('signup never adopts a wrapped session belonging to another user',async()=>{
 const auth=make(()=>({user:{id},session:session(other)}));
 assert.ok((await auth.signUp(credentials)).error);
 assert.equal((await auth.getSession()).data.session,null);
});
test('refresh response must preserve the original account',async()=>{
 let time=0;
 const auth=make(url=>session(url.search.includes('refresh_token')?other:id),()=>time);
 await auth.signInWithPassword(credentials);
 time=15000;
 assert.equal((await auth.getSession()).data.session,null);
});
test('phone_change accepts provider country digits only after owner readback',async()=>{
 const phone='+821000000000';
 const auth=make((url)=>url.pathname.endsWith('/token')?session():
  url.pathname.endsWith('/verify')?{user:{id}}:{id,phone:phone.slice(1),phone_confirmed_at:'2026-12-01T00:00:00Z'});
 await auth.signInWithPassword(credentials);
 assert.equal((await confirmPhoneVerification({auth,phone,otp:'000000',smsConfigured:true})).verified,true);
});

