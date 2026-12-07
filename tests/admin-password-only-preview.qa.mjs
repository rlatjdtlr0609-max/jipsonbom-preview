import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const ROOT=process.env.JSB_QA_URL||'http://127.0.0.1:8765/';
const ORIGIN='https://ohwkywomdqgcnptsnhwk.supabase.co';
const TEST_ACCOUNT='rlatjdtlr0609+jsb-b@gmail.com';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1366]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:880}});
  const calls=[],faults=[];
  page.on('pageerror',e=>faults.push(e.message));
  await page.route(ORIGIN+'/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   calls.push({path,method:req.method()});
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{
    'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS',
    'access-control-allow-headers':'apikey,authorization,content-type'}});
   const reply=(status,data)=>route.fulfill({status,contentType:'application/json',
    headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
   if(path==='/auth/v1/token'){
    assert.equal(req.postDataJSON().email,TEST_ACCOUNT);
    return reply(200,{access_token:'synthetic-preview-aal1',expires_in:3600});
   }
   if(path==='/auth/v1/user')return reply(200,{id:'b6424fd1-0f20-48a7-acb5-1705dd490d8d',
    email:TEST_ACCOUNT,email_confirmed_at:'2026-12-07T00:00:00Z',role:'authenticated',
    is_anonymous:false,factors:[]});
   if(path==='/auth/v1/logout')return reply(200,{});
   throw Error('AAL1 preview tried protected Supabase endpoint '+path);
  });
  await page.goto(ROOT+'admin.html',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('#dashboard').isVisible(),false);
  await page.locator('#login-email').fill(TEST_ACCOUNT);
  await page.locator('#login-password').fill('synthetic-test-password');
  await page.locator('#login-submit').click();
  await page.locator('#dashboard').waitFor({state:'visible'});
  assert.equal(await page.locator('#enroll-form').isVisible(),false);
  assert.equal(await page.locator('#mfa-form').isVisible(),false);
  assert.equal(await page.locator('#screen-nav button').count(),24);
  assert.match(await page.locator('#dashboard-message').innerText(),/DB 조회·업무처리/);
  assert.match(await page.locator('#metrics').innerText(),/DB 집계 잠금/);
  assert.equal(await page.locator('#refresh').isDisabled(),true);
  for(const tab of ['overview','requests','applications','cash','cases','roles','release']){
   await page.locator('[data-screen-id="'+tab+'"]').click();
   assert.equal(await page.locator('#workarea-title').textContent(),(await page.locator('[data-screen-id="'+tab+'"]').textContent()));
   assert.equal(await page.locator('#records-list .record-item').count(),0);
   assert.equal(await page.locator('#operation-console').isVisible(),false);
   assert.equal(await page.locator('#finance-console').isVisible(),false);
   assert.equal(await page.locator('#provider-console').isVisible(),false);
  }
  assert.deepEqual(calls.filter(x=>x.path.startsWith('/rest/v1/')),[],
   'Password-only access must not query data or invoke admin RPC');
  assert.equal(calls.filter(x=>x.path==='/auth/v1/factors').length,0);
  assert.equal(calls.filter(x=>x.path==='/auth/v1/token').length,1);
  assert.equal(calls.filter(x=>x.path==='/auth/v1/user').length,1);
  const html=await page.content();
  assert.ok(!html.includes('synthetic-preview-aal1'));
  assert.ok(!html.includes('synthetic-test-password'));
  await page.locator('#logout').click();
  await page.locator('#login-form').waitFor({state:'visible'});
  assert.equal(await page.locator('#dashboard').isVisible(),false);
  assert.equal(faults.length,0,JSON.stringify(faults));
  await page.close();
 }
 console.log('Password-only confirmed DEV test account: 24-screen preview, no MFA, NO protected RPC, logout — PASS');
}finally{await browser.close();}
