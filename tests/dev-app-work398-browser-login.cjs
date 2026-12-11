// WORK398: real Chromium renders the hosted DEV UI while GoTrue and /me
// are intercepted with synthetic fixture responses. NO genuine login,
 // passwords, SMS, role changes, jobs, or cash requests go to Supabase.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

const site='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/dev-app/';
const apiOrigin='https://ohwkywomdqgcnptsnhwk.supabase.co';
const webOrigin='https://rlatjdtlr0609-max.github.io';
const id='11111111-1111-4111-8111-111111111111';
const headers={'content-type':'application/json',
 'access-control-allow-origin':webOrigin,
 'access-control-allow-methods':'GET,POST,OPTIONS',
 'access-control-allow-headers':'apikey,authorization,content-type'};

async function check(browser,mode){
 const context=await browser.newContext({viewport:{width:390,height:860},
  serviceWorkers:'block'});
 const page=await context.newPage();
 const calls=[];
 const pageErrors=[];
 page.on('pageerror',error=>pageErrors.push(error.message));
 await page.route(apiOrigin+'/**',async route=>{
  const req=route.request(),url=new URL(req.url());
  calls.push({path:url.pathname,method:req.method()});
  const send=(status,body)=>route.fulfill({
   status,headers,body:JSON.stringify(body)
  });
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname==='/auth/v1/token'&&req.method()==='POST'){
   if(mode==='incorrect')return send(400,{error_code:'invalid_credentials'});
   return send(200,{access_token:'synthetic.jwt.token',
    refresh_token:'synthetic-refresh-token-12345678',expires_in:3600,
    user:{id}});
  }
  if(url.pathname==='/auth/v1/user'&&req.method()==='GET')
   return send(200,{id,role:'authenticated',email_confirmed_at:'2026-12-11T00:00:00Z',
    phone:null,phone_confirmed_at:null,is_anonymous:false});
  if(url.pathname==='/functions/v1/jsb-dev-app-preview/api/me'){
   if(mode==='profile-outage')return send(503,{error:'WORKFLOW_API_FAILED'});
   return send(200,{authenticated:true,environment:'development',user_id:id,
    email_verified:true,phone_verified:false,repair_intake_ready:false});
  }
  return send(404,{error:'UNEXPECTED_SYNTHETIC_ROUTE'});
 });
 try {
  const resp=await page.goto(site,{waitUntil:'domcontentloaded',timeout:35000});
  assert.equal(resp?.status(),200);
  await page.locator('#login-form input[name=email]').fill('qa@example.invalid');
  await page.locator('#login-form input[name=password]').fill('synthetic-only-12345');
  await page.locator('#login-form button[type=submit]').click();
  const expected=mode==='ok'?'로그인 성공':
   mode==='incorrect'?'로그인 확인 불가':'로그인 확인 불가';
  await page.waitForFunction(phrase=>
   (document.getElementById('login-state')?.textContent||'').includes(phrase),
   expected,{timeout:10000});
  const state=await page.locator('#login-state').innerText();
  if(mode==='ok'){
   assert.match(state,/휴대전화 인증 미완료/);
   assert.equal(await page.locator('#intake-submit').isDisabled(),true);
   assert.equal(calls.filter(x=>x.path.endsWith('/api/me')&&x.method==='GET').length,1);
  }else if(mode==='incorrect'){
   assert.match(state,/이메일과 비밀번호/);
   assert.equal(calls.filter(x=>x.path.endsWith('/api/me')).length,0);
  }else{
   assert.match(state,/업무 서버 정보를 확인하지 못했습니다/);
   assert.equal(calls.filter(x=>x.path.endsWith('/api/me')&&x.method==='GET').length,1);
  }
  assert.deepEqual(pageErrors,[]);
  console.log('WORK398_BROWSER_SYNTHETIC',JSON.stringify({mode,state,
   serverAuthRequests:calls.filter(x=>x.method!=='OPTIONS').length,
   websiteLoaded:true,realAccountSent:false}));
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const mode of ['ok','incorrect','profile-outage'])await check(browser,mode);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
