// WORK398 PR check: real Chromium + the actual local feature-branch UI;
// Supabase endpoints are intercepted with wholly synthetic responses.
// No real accounts, passwords, OTP, SMS, jobs, or payment requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const {resolve,extname}=require('node:path');
const dir=resolve(__dirname,'../dev-app');
const origin='https://ohwkywomdqgcnptsnhwk.supabase.co';
const id='11111111-1111-4111-8111-111111111111';

async function serveFixture(){
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   const path=resolve(dir,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   if(!path.startsWith(dir+'/'))throw Error('ACCESS_DENIED');
   const body=await readFile(path);
   const ext=extname(path);
   const type=ext==='.html'?'text/html; charset=utf-8':
    ext==='.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8';
   res.writeHead(200,{'content-type':type,'cache-control':'no-store'});
   res.end(body);
  }catch{
   res.writeHead(404);res.end();
  }
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 return {server,base};
}
async function verify(browser,mode,base){
 const context=await browser.newContext({viewport:{width:390,height:860},
  serviceWorkers:'block'});
 const page=await context.newPage();
 const calls=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const headers={'content-type':'application/json',
  'access-control-allow-origin':base,
  'access-control-allow-methods':'GET,POST,OPTIONS',
  'access-control-allow-headers':'apikey,authorization,content-type'};
 await page.route(origin+'/**',async route=>{
  const req=route.request(),url=new URL(req.url());
  calls.push({path:url.pathname,method:req.method()});
  const respond=(status,obj)=>route.fulfill({status,headers,body:JSON.stringify(obj)});
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname==='/auth/v1/token'&&req.method()==='POST'){
   if(mode==='incorrect')return respond(400,{error_code:'invalid_credentials'});
   return respond(200,{access_token:'synthetic.jwt.token',
    refresh_token:'synthetic-refresh-token-12345678',expires_in:3600,user:{id}});
  }
  if(url.pathname==='/auth/v1/user'&&req.method()==='GET')
   return respond(200,{id,role:'authenticated',
    email_confirmed_at:'2026-12-11T00:00:00Z',
    phone:null,phone_confirmed_at:null,is_anonymous:false});
  if(url.pathname==='/functions/v1/jsb-dev-app-preview/api/me'){
   if(mode==='profile-outage')return respond(503,{error:'WORKFLOW_API_FAILED'});
   return respond(200,{authenticated:true,environment:'development',user_id:id,
    email_verified:true,phone_verified:false,repair_intake_ready:false});
  }
  return respond(404,{error:'UNEXPECTED_SYNTHETIC_ROUTE'});
 });
 try{
  const res=await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:25000});
  assert.equal(res?.status(),200);
  await page.locator('#login-form input[name=email]').fill('qa@example.invalid');
  await page.locator('#login-form input[name=password]').fill('synthetic-only-12345');
  await page.locator('#login-form button[type=submit]').click();
  await page.waitForFunction(()=>document.getElementById('login-state')?.dataset.state!=='signed-out',
   undefined,{timeout:10000});
  const state=await page.locator('#login-state').innerText();
  if(mode==='ok'){
   assert.match(state,/로그인 성공 · 이메일 인증 완료 · 휴대전화 인증 미완료/);
   assert.equal(await page.locator('#intake-submit').isDisabled(),true);
   assert.equal(calls.filter(x=>x.path.endsWith('/api/me')&&x.method==='GET').length,1);
  }else if(mode==='incorrect'){
   assert.match(state,/로그인 확인 불가/);
   assert.match(state,/이메일과 비밀번호/);
   assert.equal(calls.filter(x=>x.path.endsWith('/api/me')).length,0);
  }else{
   assert.match(state,/업무 서버 정보를 확인하지 못했습니다/);
   assert.equal(calls.filter(x=>x.path.endsWith('/api/me')&&x.method==='GET').length,1);
  }
  assert.deepEqual(errors,[]);
  console.log('WORK398_LOCAL_BROWSER',JSON.stringify({mode,result:'PASS',
   profileReads:calls.filter(x=>x.path.endsWith('/api/me')&&x.method==='GET').length,
   credentialsSentToRealServer:false}));
 }finally{await context.close();}
}
(async()=>{
 const {server,base}=await serveFixture();
 const browser=await chromium.launch({headless:true});
 try{for(const mode of ['ok','incorrect','profile-outage'])await verify(browser,mode,base);}
 finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exit(1)});
