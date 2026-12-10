// WORK395: real network acceptance for the public DEV QA path and existing DEV API.
// No password, account creation, SMS, work order or payment is submitted.
import test from 'node:test';
import assert from 'node:assert/strict';

const WEB='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/dev-app/';
const ORIGIN='https://rlatjdtlr0609-max.github.io';
const API='https://ohwkywomdqgcnptsnhwk.supabase.co/functions/v1/jsb-dev-app-preview/api';
const get=async (url,opts={})=>{
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(16000),
  cache:'no-store',...opts});
 const body=await res.text();
 return {status:res.status,headers:res.headers,body,url};
};
test('DEV fixed URL actually serves HTML with modules and login UI',async()=>{
 const r=await get(WEB);
 assert.equal(r.status,200,JSON.stringify({url:r.url,status:r.status,body:r.body.slice(0,350)}));
 assert.match(r.headers.get('content-type')||'',/text\/html/i);
 assert.match(r.body,/<script type="module" src="\.\/work391-dev\.js"/);
 assert.match(r.body,/id="login-form"/);
 assert.match(r.body,/<fieldset disabled>/);
 assert.match(r.body,/form-action 'none'/);
 assert.doesNotMatch(r.body,/\bsb_secret_[\w-]+/);
 console.log('LIVE_UI',r.status,r.headers.get('content-type'),r.body.length);
});
test('DEV fixed URL modules all exist with browser-supported MIME',async()=>{
 for(const path of [
  'work391-dev.js','work391-dev.css',
  'work391/dev-auth-rest.mjs','work391/dev-public-config.mjs',
  'work391/dev-controller.mjs',
  'work376/auth-client.mjs','work376/workflow-client.mjs'
 ]){
  const r=await get(WEB+path);
  assert.equal(r.status,200,path+': '+r.status+' '+r.body.slice(0,120));
  const type=r.headers.get('content-type')||'';
  assert.match(type,path.endsWith('.css')?/text\/css/:/(?:javascript|ecmascript)/i,
   path+' MIME='+type);
  assert.ok(r.body.length>100,path+' '+r.body.length+' chars');
  console.log('LIVE_MODULE',path,type,r.body.length);
 }
});
test('existing DEV Edge API health returns actual payment-disabled state',async()=>{
 const r=await get(API+'/health',{headers:{Origin:ORIGIN,Accept:'application/json'}});
 assert.equal(r.status,200,'health='+r.status+' '+r.body.slice(0,400));
 assert.match(r.headers.get('access-control-allow-origin')||'',/^https:\/\/rlatjdtlr0609-max\.github\.io$/);
 const data=JSON.parse(r.body);
 assert.equal(data.mode,'DEV_ONLY');
 assert.equal(data.status,'ok');
 assert.equal(data.production,false);
 assert.equal(data.real_pg,false);
 assert.equal(data.cash_sales,false);
 console.log('LIVE_EDGE_HEALTH',data);
});
test('existing DEV API accepts exact GitHub Pages CORS preflight',async()=>{
 const r=await get(API+'/me',{method:'OPTIONS',headers:{
  Origin:ORIGIN,'Access-Control-Request-Method':'GET',
  'Access-Control-Request-Headers':'authorization'}});
 assert.equal(r.status,204,'OPTIONS /me='+r.status+' '+r.body.slice(0,200));
 assert.equal(r.headers.get('access-control-allow-origin'),ORIGIN);
 assert.match(r.headers.get('access-control-allow-headers')||'',/authorization/i);
 console.log('LIVE_CORS',r.status,r.headers.get('access-control-allow-origin'));
});
test('protected DEV API rejects anonymous business access and false origin',async()=>{
 const anon=await get(API+'/me',{headers:{Origin:ORIGIN,Accept:'application/json'}});
 assert.equal(anon.status,401,'anonymous /me='+anon.status+' '+anon.body.slice(0,200));
 assert.equal(anon.headers.get('access-control-allow-origin'),ORIGIN);
 const hostile=await get(API+'/me',{headers:{
  Origin:'https://invalid.example.com',Authorization:'Bearer a.b.c'}});
 assert.equal(hostile.status,403);
 const neverWrite=await get(API+'/customer/requests',{
  method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json'},
  body:'{"version":1,"data":{}}'});
 assert.equal(neverWrite.status,401);
 console.log('LIVE_SECURITY',anon.status,hostile.status,neverWrite.status);
});
