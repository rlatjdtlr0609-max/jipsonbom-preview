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
const calls=[];
const backend=createServer(async(req,res)=>{
 const chunks=[];for await(const part of req)chunks.push(part);
 let data=null;try{data=chunks.length?JSON.parse(Buffer.concat(chunks).toString('utf8')):null;}catch{}
 const path=req.url;
 calls.push({path,method:req.method,key:req.headers['idempotency-key']??null,
  auth:!!req.headers.authorization,origin:req.headers.origin??null,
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
 assert.equal(calls.filter(x=>x.path==='/api/guest/requests').length,2);
 assert.equal(calls.filter(x=>x.path==='/api/guest/requests')[1].key,guestCalls[0].key,
  'same payload must reuse idempotency key');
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
 console.log('PASS DEV MAIN WORK01: guest + member + status + idempotent retry + file block + host/origin guard + public unchanged');
}finally{
 await browser.close();
 app.close();backend.close();
}
