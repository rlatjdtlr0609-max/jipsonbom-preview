import test from 'node:test';
import assert from 'node:assert/strict';

// Public CORS preflight only. This test never sends an SMS, creates a user,
// submits an OTP, authenticates a real account, or writes to a database.
const ORIGIN='https://rlatjdtlr0609-max.github.io';
const BASE='https://ohwkywomdqgcnptsnhwk.supabase.co/auth/v1';
async function preflight(path,method){
 const res=await fetch(BASE+path,{method:'OPTIONS',headers:{
  Origin:ORIGIN,
  'Access-Control-Request-Method':method,
  'Access-Control-Request-Headers':'apikey,authorization,content-type'
 },redirect:'error',signal:AbortSignal.timeout(16000)});
 const allow=res.headers.get('access-control-allow-origin');
 const methods=res.headers.get('access-control-allow-methods')||'';
 assert.ok([200,204].includes(res.status),path+': HTTP '+res.status);
 assert.ok(allow==='*'||allow===ORIGIN,path+': CORS origin '+allow);
 assert.ok(methods.toUpperCase().includes(method),path+': methods '+methods);
 return {status:res.status,origin:allow,methods};
}
test('existing DEV Auth supports browser login POST preflight',async()=>{
 const r=await preflight('/token?grant_type=password','POST');
 console.log('GO_TRUE_LOGIN_CORS',r);
});
test('existing DEV Auth supports signed phone update PUT preflight',async()=>{
 const r=await preflight('/user','PUT');
 console.log('GO_TRUE_PHONE_CHANGE_CORS',r);
});
test('existing DEV Auth supports phone OTP verification POST preflight',async()=>{
 const r=await preflight('/verify','POST');
 console.log('GO_TRUE_PHONE_OTP_CORS',r);
});
