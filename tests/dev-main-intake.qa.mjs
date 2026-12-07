import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createDevMainServer} from '../scripts/dev-main-intake-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');

const ID='20000000-0000-4000-8000-000000000001';
const MID='20000000-0000-4000-8000-000000000002';
const UID='30000000-0000-4000-8000-000000000001';
const GRANT='c'.repeat(64);
const TOKEN='synthetic.token.member';
const PHOTO_ID='40000000-0000-4000-8000-000000000001';
const calls=[];
let uploadFailures=0,mediaReady=false;
const backend=createServer(async(req,res)=>{
 const chunks=[];for await(const part of req)chunks.push(part);
 let data=null;try{data=chunks.length?JSON.parse(Buffer.concat(chunks).toString('utf8')):null;}catch{}
 const path=req.url;
 calls.push({path,method:req.method,key:req.headers['idempotency-key']??null,
  auth:!!req.headers.authorization,grant:!!req.headers['x-guest-grant'],
  mime:req.headers['content-type']??null,extension:req.headers['x-file-extension']??null,
  size:Buffer.concat(chunks).length,origin:req.headers.origin??null,
  data:data&&(path?.includes('/requests')||path==='/api/guest/status')?data:null});
 const response=(status,value)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(value));};
 if(req.headers.origin!=='http://127.0.0.1:'+req.socket.localPort)return response(403,{error:'BAD_PROXY_ORIGIN'});
 if(path==='/api/auth/login'&&req.method==='POST')return response(200,{
  access_token:TOKEN,user:{id:UID}});
 if(path==='/api/auth/user'&&req.method==='GET'&&req.headers.authorization==='Bearer '+TOKEN)
  return response(200,{id:UID,email:'qa-a@example.invalid'});
 if(path==='/api/auth/logout'&&req.method==='POST')return response(200,{signedOut:true});
 if(path==='/api/guest/requests'&&req.method==='POST'){
  if(!/^[a-f0-9]{64}$/.test(req.headers['idempotency-key']??''))return response(422,{error:'KEY_REQUIRED'});
  if(data?.phone!=='01000000000'||data?.policyVersion!=='work01-dev-v1'||data?.privacy!==true)
   return response(422,{error:'INVALID_DEVELOPMENT_INTAKE'});
  return response(201,{id:ID,token:GRANT});
 }
 if(path==='/api/guest/status'&&req.method==='POST'){
  if(data?.id!==ID||data?.token!==GRANT)return response(404,{error:'NOT_FOUND'});
  return response(200,{id:ID,status:'submitted'});
 }
 if(path==='/api/member/requests'&&req.method==='POST'){
  if(req.headers.authorization!=='Bearer '+TOKEN)return response(401,{error:'AUTH_REQUIRED'});
  if(data?.phone!=='01000000000'||data?.policyVersion!=='work01-dev-v1')
   return response(422,{error:'INVALID_DEVELOPMENT_INTAKE'});
  return response(201,{id:MID});
 }
 if(path==='/api/member/requests/'+MID&&req.method==='GET'&&req.headers.authorization==='Bearer '+TOKEN)
  return response(200,{id:MID,status:'submitted'});
 if(/^\/api\/work11\/upload\/INTAKE\/[0-9a-f-]{36}$/i.test(path)&&req.method==='POST'){
  if(![GRANT,'Bearer '+TOKEN].includes(req.headers['x-guest-grant']||req.headers.authorization))
   return response(403,{error:'ACCESS_DENIED'});
  if(req.headers['content-type']!=='image/png'||
    req.headers['x-file-extension']!=='png'||!Buffer.concat(chunks).subarray(0,8).equals(
    Buffer.from('89504e470d0a1a0a','hex')))
   return response(422,{error:'INVALID_FILE'});
  if(uploadFailures>0){uploadFailures--;return response(503,{error:'STORAGE_UNAVAILABLE'});}
  mediaReady=true;
  return response(200,{id:PHOTO_ID,state:'ACCEPTED'});
 }
 if(/^\/api\/work11\/action\/INTAKE\/[0-9a-f-]{36}$/i.test(path)&&req.method==='POST'){
  if(data?.action!=='intake_state')return response(403,{error:'ACCESS_DENIED'});
  if(![GRANT,'Bearer '+TOKEN].includes(req.headers['x-guest-grant']||req.headers.authorization))
   return response(403,{error:'ACCESS_DENIED'});
  return response(200,{address_state:'NEEDS_NORMALIZATION',media_state:mediaReady?'READY':'WAITING'});
 }
 return response(404,{error:'NOT_FOUND'});
});
backend.listen(0,'127.0.0.1');await once(backend,'listening');
const app=createDevMainServer({backendOrigin:'http://127.0.0.1:'+backend.address().port});
app.listen(0,'127.0.0.1');await once(app,'listening');
const base='http://127.0.0.1:'+app.address().port;
const browser=await chromium.launch({headless:true});
try{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/connect-src 'none'/);
 assert.ok(!html.includes('dev-main-intake.js'),'Public fixed link must not enable private API');
 const plain=await browser.newPage({viewport:{width:390,height:844}});
 await plain.goto(base+'/#customer',{waitUntil:'networkidle'});
 assert.equal(await plain.locator('#jsb-dev-login').count(),0,'public homepage must remain unchanged');
 assert.equal(calls.length,0,'no authentication calls from public-like preview');
 await plain.close();
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/?jsb_dev=1#customer',{waitUntil:'networkidle'});
 await page.locator('#jsb-dev-auth').waitFor({state:'attached'});
 assert.equal(await page.locator('#jsb-dev-auth').isVisible(),false);
 assert.equal(await page.locator('#requestForm [name=title]').getAttribute('readonly'),null);
 assert.equal(await page.locator('#requestForm [name=address]').getAttribute('readonly'),null);
 await page.locator('#requestForm [name=title]').fill('QA-싱크대 가상 점검');
 await page.locator('#requestForm [name=note]').fill('QA-누수 합성 현상');
 await page.locator('#requestForm [name=address]').fill('QA-예시 지역');
 await page.locator('#requestForm [name=devTerms]').check();
 await page.locator('#requestForm [name=devPrivacy]').check();
 await page.locator('#requestForm [name=devContact]').check();
 // An image selected in the old form must never be silently ignored on submission.
 await page.locator('#preview-media').setInputFiles({
  name:'synthetic.jpeg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,217])
 });
 await page.locator('#requestForm button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('WORK11 검역'));
 assert.equal(calls.filter(x=>x.path.includes('/requests')).length,0);
 await page.locator('#preview-media').setInputFiles([]);
 await page.locator('#requestForm button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('개발용 합성 접수가 저장되었습니다'));
 const first=await page.locator('#preview-receipt').textContent();
 assert.ok(first.includes(ID));
 assert.ok(!first.includes(GRANT));
 const guestCalls=calls.filter(x=>x.path==='/api/guest/requests');
 assert.equal(guestCalls.length,1);
 assert.equal(guestCalls[0].data.category,'수전·배관');
 assert.equal(guestCalls[0].data.name,'QA-집손봄');
 assert.deepEqual(Object.keys(guestCalls[0].data).sort(),
  ['name','phone','category','description','address','terms','privacy',
   'contactConfirmed','policyVersion'].sort());
 await page.locator('#requestForm button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('개발용 합성 접수가 저장되었습니다'));
 await page.waitForTimeout(50);
 assert.equal(calls.filter(x=>x.path==='/api/guest/requests').length,1,
  'same already-saved receipt must not submit another request');
 assert.equal(guestCalls[0].key,calls.filter(x=>x.path==='/api/guest/requests')[0].key,
  'same payload preserves original idempotency key');
 await page.locator('#jsb-dev-status').click();
 await page.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('확인된 상태: submitted'));
 const guestStatus=calls.find(x=>x.path==='/api/guest/status');
 assert.deepEqual(guestStatus.data,{id:ID,token:GRANT});
 await page.locator('#intake-account').selectOption({index:1});
 await page.locator('#jsb-dev-login').waitFor({state:'visible'});
 await page.locator('#jsb-dev-login [name=loginEmail]').fill('qa-a@example.invalid');
 await page.locator('#jsb-dev-login [name=loginPassword]').fill('qa-password-synthetic-only');
 await page.locator('#jsb-dev-login button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#jsb-dev-state')?.textContent.includes('인증된 개발용 회원'));
 assert.equal(await page.locator('#jsb-dev-login [name=loginPassword]').inputValue(),'');
 assert.equal(await page.locator('#jsb-dev-status').isVisible(),false,
  'switching account must not carry guest proof into member account');
 await page.locator('#requestForm button[type=submit]').click();
 await page.waitForFunction(expected=>document.querySelector('#preview-receipt')?.textContent.includes(expected),MID);
 const memberPost=calls.filter(x=>x.path==='/api/member/requests');
 assert.equal(memberPost.length,1);
 assert.equal(memberPost[0].auth,true);
 assert.equal(memberPost[0].data.privacy,true);
 await page.locator('#jsb-dev-status').click();
 await page.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('확인된 상태: submitted'));
 assert.equal(calls.filter(x=>x.path==='/api/member/requests/'+MID).length,1);
 const content=await page.content();
 assert.ok(!content.includes(TOKEN),'member session never put into DOM');
 assert.ok(!content.includes(GRANT),'guest token never put into DOM');
 assert.ok(!content.includes('qa-password-synthetic-only'));
 const persistent=await page.evaluate(()=>[localStorage.length,sessionStorage.length,document.cookie]);
 assert.deepEqual(persistent,[0,0,'']);
 await page.locator('#jsb-dev-auth button[type=button]').click();
 await page.waitForFunction(()=>document.querySelector('#jsb-dev-state')?.textContent.includes('로그아웃'));
 assert.equal(await page.locator('#jsb-dev-status').isVisible(),false);
 assert.equal(calls.filter(x=>x.path==='/api/auth/logout').length,1);
 assert.equal(errors.length,0,JSON.stringify(errors));
 await page.close();
 const outsider=await fetch(base+'/?jsb_dev=1',{headers:{host:'evil.example',origin:'https://evil.example'}});
 assert.equal(outsider.status,403);
 const outsiderApi=await fetch(base+'/api/guest/requests',{method:'POST',headers:{origin:'https://evil.example'}});
 assert.equal(outsiderApi.status,403);
 const unknown=await fetch(base+'/api/admin/reviews',{method:'POST'});
 assert.equal(unknown.status,404);

 // WORK11 uses the existing private scan/immutable storage handler.
 // The synthetic backend below verifies browser/bridge framing, authorization
 // and state transitions. Real scanner/storage remains covered by WORK11 tests.
 const photo=Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
 const photoPage=await browser.newPage({viewport:{width:390,height:844}});
 const mediaErrors=[];photoPage.on('pageerror',e=>mediaErrors.push(e.message));
 await photoPage.goto(base+'/?jsb_dev=1#customer',{waitUntil:'networkidle'});
 await photoPage.locator('#requestForm [name=title]').fill('QA-합성 사진 접수');
 await photoPage.locator('#requestForm [name=note]').fill('QA-합성 사진 검역 시험');
 await photoPage.locator('#requestForm [name=address]').fill('QA-예시 주소');
 for(const key of ['devTerms','devPrivacy','devContact','devSyntheticMedia'])
  await photoPage.locator('#requestForm [name='+key+']').check();
 await photoPage.locator('#preview-media').setInputFiles({
  name:'QA-synthetic.png',mimeType:'image/png',buffer:photo
 });
 uploadFailures=1;mediaReady=false;
 const beforeMediaIntakes=calls.filter(c=>c.path==='/api/guest/requests').length;
 await photoPage.locator('#requestForm button[type=submit]').click();
 await photoPage.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('사진 WORK11 검역·비공개 연결 미완료'));
 assert.equal(calls.filter(c=>c.path==='/api/guest/requests').length,beforeMediaIntakes+1);
 const firstPhotoIntake=calls.filter(c=>c.path==='/api/guest/requests').at(-1);
 assert.deepEqual(firstPhotoIntake.data.work11,{photos:1,videos:0});
 const firstMediaUpload=calls.filter(c=>c.path==='/api/work11/upload/INTAKE/'+ID).at(-1);
 assert.ok(firstMediaUpload?.grant&&!firstMediaUpload.auth);
 assert.ok(/^[a-f0-9-]{36}$/i.test(firstMediaUpload.key));
 assert.equal(firstMediaUpload.mime,'image/png');
 assert.equal(firstMediaUpload.extension,'png');
 assert.equal(firstMediaUpload.size,photo.length);
 assert.match(await photoPage.locator('#preview-receipt').textContent(),/기본 접수 저장됨/);
 await photoPage.locator('#requestForm button[type=submit]').click();
 await photoPage.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('검역·비공개 연결 완료'));
 assert.equal(calls.filter(c=>c.path==='/api/guest/requests').length,beforeMediaIntakes+1,
  'a failed photo upload must NOT create another intake');
 const allPhotoUploads=calls.filter(c=>c.path==='/api/work11/upload/INTAKE/'+ID);
 assert.equal(allPhotoUploads.length,2);
 assert.equal(allPhotoUploads[0].key,allPhotoUploads[1].key,'same byte hash preserves WORK11 retry key');
 assert.equal(calls.filter(c=>c.path==='/api/work11/action/INTAKE/'+ID).length,1);
 assert.match(await photoPage.locator('#preview-receipt').textContent(),/주소 검토 대기/);
 // Another click on the identical completed request must not create a new
 // customer intake or upload the already-accepted photo again.
 await photoPage.locator('#requestForm button[type=submit]').click();
 await photoPage.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('검역·비공개 연결 완료'));
 await photoPage.waitForTimeout(60);
 assert.equal(calls.filter(c=>c.path==='/api/guest/requests').length,beforeMediaIntakes+1);
 assert.equal(calls.filter(c=>c.path==='/api/work11/upload/INTAKE/'+ID).length,2);
 assert.ok(!(await photoPage.content()).includes(GRANT),'grant never written into document');
 await photoPage.close();

 // Member ownership: media PUT must include member JWT and never a guest grant.
 const memberPhoto=await browser.newPage({viewport:{width:1366,height:850}});
 await memberPhoto.goto(base+'/?jsb_dev=1#customer',{waitUntil:'networkidle'});
 await memberPhoto.locator('#intake-account').selectOption({index:1});
 await memberPhoto.locator('#jsb-dev-login [name=loginEmail]').fill('qa-a@example.invalid');
 await memberPhoto.locator('#jsb-dev-login [name=loginPassword]').fill('synthetic-password');
 await memberPhoto.locator('#jsb-dev-login button[type=submit]').click();
 await memberPhoto.waitForFunction(()=>document.querySelector('#jsb-dev-state')?.textContent.includes('인증된 개발용 회원'));
 await memberPhoto.locator('#requestForm [name=title]').fill('QA-회원 사진 접수');
 await memberPhoto.locator('#requestForm [name=note]').fill('QA-회원 합성 사진');
 await memberPhoto.locator('#requestForm [name=address]').fill('QA-회원 가상 주소');
 for(const key of ['devTerms','devPrivacy','devContact','devSyntheticMedia'])
  await memberPhoto.locator('#requestForm [name='+key+']').check();
 await memberPhoto.locator('#preview-media').setInputFiles({
  name:'QA-photo.png',mimeType:'image/png',buffer:photo
 });
 mediaReady=false;
 await memberPhoto.locator('#requestForm button[type=submit]').click();
 await memberPhoto.waitForFunction(()=>document.querySelector('#preview-receipt')?.textContent.includes('검역·비공개 연결 완료'));
 const memberUpload=calls.filter(c=>c.path==='/api/work11/upload/INTAKE/'+MID).at(-1);
 assert.equal(memberUpload.auth,true);
 assert.equal(memberUpload.grant,false);
 assert.equal(calls.filter(c=>c.path==='/api/work11/action/INTAKE/'+MID).length,1);
 assert.deepEqual(calls.filter(c=>c.path==='/api/member/requests').at(-1).data.work11,
  {photos:1,videos:0});
 await memberPhoto.close();

 // No other WORK11 operation may be tunneled through the homepage's localhost bridge.
 const unauth=await fetch(base+'/api/work11/upload/INTAKE/'+ID,{method:'POST',headers:{
  'content-type':'image/png','x-file-extension':'png','idempotency-key':PHOTO_ID},body:photo});
 assert.equal(unauth.status,401);
 const forbidden=await fetch(base+'/api/work11/action/INTAKE/'+ID,{method:'POST',
  headers:{'content-type':'application/json','x-guest-grant':GRANT},
  body:JSON.stringify({action:'remove',data:{}})});
 assert.equal(forbidden.status,403);
 const forbiddenAdmin=await fetch(base+'/api/work11/upload/ADMIN/'+ID,{method:'POST',
  headers:{'content-type':'image/png','x-file-extension':'png','idempotency-key':PHOTO_ID,
   'x-guest-grant':GRANT},body:photo});
 assert.equal(forbiddenAdmin.status,404);
 const badType=await fetch(base+'/api/work11/upload/INTAKE/'+ID,{method:'POST',
  headers:{'content-type':'application/pdf','x-file-extension':'pdf',
   'idempotency-key':PHOTO_ID,'x-guest-grant':GRANT},body:photo});
 assert.equal(badType.status,415);
 assert.equal(mediaErrors.length,0,JSON.stringify(mediaErrors));

 console.log('PASS DEV MAIN WORK01+WORK11: guest/member intake, private scan upload contract, accepted+READY, retry/denial, no public activation');
}finally{
 await browser.close();
 app.close();backend.close();
}
