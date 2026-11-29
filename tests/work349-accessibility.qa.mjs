import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.JSB_QA_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 for(const reducedMotion of ['reduce','no-preference']){
  for(const width of [390,1280]){
   const context=await browser.newContext({viewport:{width,height:860},reducedMotion});
   const page=await context.newPage(),errors=[],writes=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());if(new URL(r.url()).origin!==new URL(base).origin)external.push(r.url());});
   await page.addInitScript(()=>{
    window.__work349Scrolls=[];
    Element.prototype.scrollIntoView=function(options){window.__work349Scrolls.push(options);};
   });
   await page.goto(base+'worker.html',{waitUntil:'networkidle'});
   const tab=page.locator('.role-tabs a[aria-current="page"]');
   const minHeight=await tab.evaluate(el=>parseFloat(getComputedStyle(el).minHeight));
   assert.ok(minHeight>=44,'role tab too small '+minHeight+'px');
   await page.locator('aside.dashnav [data-scroll="wallet"]').click();
   const moves=await page.evaluate(()=>window.__work349Scrolls);
   assert.ok(moves.length>0,'no role scroll action recorded');
   assert.equal(moves.at(-1).behavior,reducedMotion==='reduce'?'auto':'smooth');
   assert.deepEqual(errors,[]);
   assert.deepEqual(writes,[]);
   assert.deepEqual(external,[]);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
   assert.ok(overflow<=8,'horizontal overflow '+width);
   await context.close();
  }
 }
 console.log('WORK349 reduced-motion, touch target 390/1280px PASS');
}finally{await browser.close();}
