/* WORK351: real HTTP smoke of the six unmodified permanent DEV preview URLs.
 * This is not signed-user E2E and does not authorize real operations or PG.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
const base='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/';
const endpoints=Object.freeze([
 ['index.html','work226-service-coverage.js'],
 ['customer.html','work319-local-image-privacy.js'],
 ['worker.html','work214-cash-preview.js'],
 ['repair-company.html','work213-notice-preview.js'],
 ['construction.html','role-pages.js'],
 ['admin.html','admin.js']
]);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(path){
 const response=await fetch(base+path+'?work351=20261129',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'Accept':'text/html, text/javascript, */*'}});
 return {status:response.status,contentType:response.headers.get('content-type')||'',body:await response.text()};
}
async function eventually(path,condition){
 let last='no response';
 for(let attempt=0;attempt<4;attempt++){
  try{
   const result=await get(path);
   if(result.status===200&&condition(result))return result;
   last='HTTP '+result.status+' expected feature marker not yet visible';
  }catch(error){last=error?.name||'CONNECTION_ERROR';}
  if(attempt<3)await wait(4500);
 }
 throw Error('WORK351_DEPLOYMENT_NOT_VERIFIED: '+path+' '+last);
}
test('WORK351 actual HTTPS fixed links retain original roles and release safeguards',async()=>{
 for(const [path,marker] of endpoints){
  const {body,contentType}=await eventually(path,({body,contentType})=>body.includes(marker)&&contentType.toLowerCase().includes('text/html'));
  assert.match(body,/Content-Security-Policy/,path);
  assert.match(body,/name="robots" content="noindex,nofollow/,path);
  assert.ok(!/sb_secret_[A-Za-z0-9_-]{12,}/i.test(body),'secret key in '+path);
  assert.ok(body.includes(marker),'missing release marker '+path);
 }
});
test('WORK351 actual live JS assets preserve safe fee and photo privacy',async()=>{
 const fee=await eventually('role-pages.js',({body})=>body.includes('amount%10===0')&&body.includes('amount/10'));
 assert.doesNotMatch(fee.body,/amount\*\.1/);
 const photo=await eventually('work319-local-image-privacy.js',({body})=>body.includes('createImageBitmap')&&body.includes('toBlob'));
 assert.doesNotMatch(photo.body,/\bfetch\s*\(|\blocalStorage\b|\bsessionStorage\b/);
});
