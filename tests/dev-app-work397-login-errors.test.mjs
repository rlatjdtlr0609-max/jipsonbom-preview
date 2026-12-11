import test from 'node:test';
import assert from 'node:assert/strict';
import {createWork391Auth} from '../dev-app/work391/dev-auth-rest.mjs';
import {signInMember} from '../dev-app/work376/auth-client.mjs';

const input={email:'customer@example.invalid',password:'fixture-only'};
const cases=[
 ['credential rejection',400,{error_code:'invalid_credentials'},'LOGIN_FAILED'],
 ['rate limit',429,{},'LOGIN_RATE_LIMITED'],
 ['server error',503,{code:'invalid_credentials'},'SUPABASE_AUTH_UNAVAILABLE'],
 ['unknown response',400,{message:'untrusted private detail'},'SUPABASE_AUTH_UNAVAILABLE'],
 ['incomplete success',200,{user:{}},'SUPABASE_AUTH_UNAVAILABLE'],
 ['connection failure',0,null,'LOGIN_NETWORK_ERROR']
];
for(const [name,status,body,message] of cases){
 test(name,async()=>{
  const transport=async()=>{
   if(status===0)throw new TypeError('connection failed');
   return Response.json(body,{status});
  };
  const {auth}=createWork391Auth({transport});
  await assert.rejects(signInMember({auth,...input}),{message});
  assert.equal((await auth.getSession()).data.session,null);
 });
}
