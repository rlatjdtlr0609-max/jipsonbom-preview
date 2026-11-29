import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.JSB_QA_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],external=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
   if(new URL(r.url()).origin!==new URL(base).origin)external.push(r.url());
   if(!['GET','HEAD'].includes(r.method()))writes.push(r.method()+' '+r.url());
  });
  await page.goto(base+'index.html',{waitUntil:'networkidle'});
  assert.equal(await page.locator('#hySearch input').count(),1);
  assert.equal(await page.locator('#work211-category').count(),0);
  assert.equal(await page.locator('#standalone-pages > nav a').count(),4);
  assert.equal(await page.locator('#service-centers nav a:visible').count(),0);
  const field=page.locator('#hyQuery'),submit=page.locator('#hySearch button[type=submit]');
  assert.equal(await field.getAttribute('aria-describedby'),'hySearchStatus');
  assert.equal(await page.evaluate(()=>window.JSBServiceSearch?.isConfigured()),true);
  await submit.click();
  assert.equal(await page.locator('#intake-choice').evaluate(x=>x.open),false,'empty search cannot open unclassified intake');
  assert.match(await page.locator('#hySearchStatus').textContent(),/입력해 주세요/);
  await field.fill('없는 수리 123@');
  await submit.click();
  assert.equal(await page.locator('#intake-choice').evaluate(x=>x.open),false);
  assert.match(await page.locator('#hySearchStatus').textContent(),/찾지 못했습니다/);
  await field.fill('배관');
  assert.ok(await page.locator('#hySearchResults button:visible').count()>=2);
  await submit.click();
  assert.equal(await page.locator('#intake-choice').evaluate(x=>x.open),false,'ambiguous plumbing not auto-classified');
  await page.locator('#hySearchResults button[data-cat="배관 점검"]').click();
  assert.equal(await page.locator('#intake-choice').evaluate(x=>x.open),true,'explicit category choice opens existing modal');
  await page.locator('#intake-choice').evaluate(x=>x.close());
  await field.fill('싱크대 누수');
  await submit.click();
  assert.equal(await page.locator('#intake-choice').evaluate(x=>x.open),true,'known synonym opens existing intake');
  await page.locator('#intake-choice [data-intake-guest]').first().click();
  assert.equal(await page.locator('#intake-category').inputValue(),'수전·배관','same category must reach actual existing customer intake');
  assert.equal(await page.locator('[data-screen="customer"]').isVisible(),true);
  await page.goto(base+'index.html',{waitUntil:'networkidle'});
  await page.locator('#hyQuery').fill('전등 교체');
  await page.locator('#hySearch button[type=submit]').click();
  assert.equal(await page.locator('#intake-choice').evaluate(x=>x.open),true);
  await page.locator('#intake-choice [data-intake-guest]').first().click();
  assert.equal(await page.locator('#intake-category').inputValue(),'전기·조명');
  const dim=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(dim<=8,'horizontal overflow '+width);
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  assert.deepEqual(writes,[]);
  console.log('WORK353-356 search and intake browser QA PASS '+width+'px');
  await page.close();
 }
}finally{await browser.close();}