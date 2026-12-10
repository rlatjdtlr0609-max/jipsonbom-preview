// WORK395: real Chromium smoke of LIVE GitHub Pages + existing DEV Supabase.
// Do not submit credentials or create customer/worker/booking records.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const URL='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/dev-app/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const results=[];
 try{
  for(const width of [390,768,1440]){
   const context=await browser.newContext({
    viewport:{width,height:900},ignoreHTTPSErrors:false,
    serviceWorkers:'block'
   });
   const page=await context.newPage();
   const pageErrors=[],failedRequests=[];
   page.on('pageerror',error=>pageErrors.push(String(error)));
   page.on('requestfailed',request=>failedRequests.push(
    request.method()+' '+request.url()+' '+request.failure()?.errorText));
   let result={width};
   try{
    const response=await page.goto(URL,{waitUntil:'domcontentloaded',timeout:35000});
    assert.equal(response?.status(),200);
    await page.locator('#health-button').click();
    await page.waitForFunction(()=>{
     const t=document.querySelector('#health-message')?.textContent||'';
     return t.includes('DEV Edge API 응답 확인')||t.includes('DEV API 상태:');
    },undefined,{timeout:18000});
    const health=await page.locator('#health-message').innerText();
    assert.match(health,/DEV Edge API 응답 확인/,
     'real browser health failed at '+width+': '+health);
    assert.equal(await page.locator('#signup-form fieldset').isDisabled(),true);
    assert.equal(await page.locator('#intake-submit').isDisabled(),true);
    assert.equal(await page.locator('#login-form button[type=submit]').isEnabled(),true);
    await page.locator('#worker-jobs').click();
    await page.waitForFunction(()=>
     document.querySelector('#workflow-message')?.textContent?.includes('로그인 후 다시 이용'),{
      timeout:14000
     },undefined,{timeout:14000});
    const size=await page.evaluate(()=>({
     viewport:innerWidth,document:document.documentElement.scrollWidth
    }));
    assert.ok(size.document<=size.viewport+4,
     'mobile/tablet overflow '+JSON.stringify(size));
    assert.deepEqual(pageErrors,[], 'JS page errors: '+JSON.stringify(pageErrors));
    assert.deepEqual(failedRequests,[],'failed network requests: '+JSON.stringify(failedRequests));
    result={...result,status:'PASS',health,screen:size};
   }catch(e){
    result={...result,status:'FAIL',reason:String(e),
     pageErrors,failedRequests,
     healthText:await page.locator('#health-message').innerText().catch(()=>null)};
    fs.writeFileSync('dev-app-failed-'+width+'.png',
     await page.screenshot({fullPage:true}).catch(()=>Buffer.alloc(0)));
   }finally{
    results.push(result);
    await context.close();
   }
  }
 }finally{await browser.close()}
 console.log(JSON.stringify({test:'LIVE_DEV_APP_CHROMIUM',results},null,2));
 if(results.some(x=>x.status!=='PASS'))process.exit(1);
})().catch(err=>{console.error(err);process.exit(1)});
