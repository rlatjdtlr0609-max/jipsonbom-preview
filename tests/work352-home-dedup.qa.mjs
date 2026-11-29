import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const BASE=process.env.JSB_QA_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],external=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
   if(new URL(r.url()).origin!==new URL(BASE).origin)external.push(r.url());
   if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());
  });
  await page.goto(BASE+'index.html',{waitUntil:'networkidle'});
  assert.equal(await page.locator('main#screen [data-screen]').count(),7);
  assert.equal(await page.locator('#standalone-pages > nav a').count(),4);
  assert.equal(await page.locator('#service-centers').count(),1);
  assert.equal(await page.locator('#service-centers').evaluate(el=>el.tagName),'DETAILS');
  assert.equal(await page.locator('#service-centers').evaluate(el=>el.open),false);
  assert.equal(await page.locator('#service-centers nav a:visible').count(),0,'duplicate legacy cards visible by default');
  assert.equal(await page.getByRole('heading',{name:'전체 서비스'}).count(),0,'duplicate main title must be removed');
  assert.equal(await page.locator('#work211-guide').count(),1);
  assert.equal(await page.locator('#work211-guide').evaluate(el=>el.open),false);
  assert.equal(await page.locator('#work211-category').count(),0,'second repair-category selector must be removed');
  assert.equal(await page.locator('#hySearch input').count(),1,'single service search');
  const title=await page.locator('#standalone-pages h2').textContent();
  assert.match(title,/서비스별 이용 페이지/);
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  assert.ok(widths.scroll<=widths.client+8,'horizontal overflow '+width+' '+JSON.stringify(widths));
  await page.locator('#hyQuery').fill('싱크대 누수');
  await page.locator('#hySearch button[type=submit]').click();
  assert.equal(await page.locator('#intake-choice').evaluate(el=>el.open),true);
  await page.locator('#intake-choice').evaluate(el=>el.close());
  await page.locator('#work211-guide summary').click();
  assert.equal(await page.locator('.work211-prep span').count(),3,'preparation guide preserved');
  await page.locator('.work211-action').click();
  assert.equal(await page.locator('#intake-choice').evaluate(el=>el.open),true);
  await page.locator('#intake-choice').evaluate(el=>el.close());
  await page.locator('#service-centers summary').click();
  assert.equal(await page.locator('#service-centers nav a:visible').count(),4,'legacy routes must remain accessible when expanded');
  await page.locator('#service-centers [data-go=worker]').click();
  assert.equal(await page.locator('[data-screen=worker]').isVisible(),true,'old integrated worker route still works');
  assert.deepEqual(errors,[],'JS errors '+width);
  assert.deepEqual(external,[],'external calls '+width);
  assert.deepEqual(writes,[],'unsafe writes '+width);
  console.log('WORK352 PASS duplicate section removal / original routes / no network '+width+'px');
  await page.close();
 }
}finally{await browser.close();}
