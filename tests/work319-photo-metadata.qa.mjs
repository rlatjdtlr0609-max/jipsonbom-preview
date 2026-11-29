import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base=process.env.JSB_QA_URL||'http://127.0.0.1:8765/';
function crc32(buf){let crc=0xffffffff;for(const b of buf){crc^=b;for(let i=0;i<8;i++)crc=(crc&1)?(crc>>>1)^0xedb88320:crc>>>1;}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type,'ascii');const length=Buffer.alloc(4),checksum=Buffer.alloc(4);length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,checksum]);}
function exifPNG(png){assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.subarray(-8,-4).toString(),'IEND');const text=Buffer.from('Comment\x00GPSLatitude=36.1234;GPSLongitude=127.5678;SecretCameraSerial=ABC','latin1');return Buffer.concat([png.subarray(0,-12),chunk('tEXt',text),png.subarray(-12)]);}
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
  const errors=[],external=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin)external.push(r.url());if(!['GET','HEAD'].includes(r.method()))writes.push(r.method()+' '+r.url());});
  await page.goto(base+'customer.html',{waitUntil:'networkidle'});
  const panel=page.locator('#work319-photo-privacy');
  assert.equal(await panel.count(),1);
  assert.match(await panel.textContent(),/기사게시판 공개용으로 승인된 이미지가 아니며/);
  const input=page.locator('#preview-media');
  const source=await page.locator('.role-heading h2').screenshot({type:'png'});
  const withGps=exifPNG(source);
  assert.ok(withGps.includes(Buffer.from('GPSLatitude')));
  await input.setInputFiles({name:'camera.png',mimeType:'image/png',buffer:withGps});
  await page.waitForFunction(()=>document.querySelector('#preview-file')?.textContent.includes('브라우저 사전검사 통과'));
  await panel.locator('button#work319-reencode').click();
  await page.waitForFunction(()=>document.querySelector('#work319-status')?.textContent.includes('사본 준비 완료'));
  const link=panel.locator('#work319-download');
  assert.equal(await link.isVisible(),true);
  const dl=page.waitForEvent('download');
  await link.click();
  const saved=await readFile(await (await dl).path());
  assert.equal(saved.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(saved.includes(Buffer.from('GPSLatitude')),false);
  assert.equal(saved.includes(Buffer.from('GPSLongitude')),false);
  assert.equal(saved.includes(Buffer.from('SecretCameraSerial')),false);
  assert.match(await panel.locator('#work319-status').textContent(),/서버에 전송하지 않았습니다/);
  await input.setInputFiles({name:'fake.png',mimeType:'image/png',buffer:Buffer.from('malware-dummy-file')});
  assert.equal(await link.isVisible(),false);
  await panel.locator('button#work319-reencode').click();
  assert.match(await panel.locator('#work319-status').textContent(),/JPEG·PNG 사진을 1장 선택|변환에 실패/);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=8,'horizontal overflow at '+width);
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  assert.deepEqual(writes,[]);
  console.log('WORK319 GPS metadata stripped, no network '+width+'px');
  await page.close();
 }
}finally{await browser.close();}
