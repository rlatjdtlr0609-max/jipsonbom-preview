import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

test('WORK357 guide explains the six MASTER_11 steps',async()=>{
  const guide=await read('guide.html');
  const steps=[...guide.matchAll(/<li><span class="num">STEP (\d{2})<\/span>/g)].map(match=>match[1]);
  assert.deepEqual(steps,['01','02','03','04','05','06']);
  for(const term of ['비회원 접수는 접수별 인증','기사 매칭','견적 확인','방문 일정 확정','완료 확인','수리이력·A/S']) {
    assert.ok(guide.includes(term),'Missing process: '+term);
  }
});

test('WORK357 guide remains public-demo-only and collects no data',async()=>{
  const guide=await read('guide.html');
  assert.match(guide,/<html lang="ko">/);
  assert.match(guide,/name="viewport"/);
  assert.match(guide,/connect-src 'none'/);
  assert.match(guide,/form-action 'none'/);
  assert.match(guide,/script-src 'none'/);
  assert.match(guide,/name="robots" content="noindex,nofollow"/);
  assert.doesNotMatch(guide,/<(?:form|script|input|textarea)\b/i);
  assert.doesNotMatch(guide,/https?:\/\/|fetch\s*\(|localStorage|sessionStorage/i);
  assert.match(guide,/실제 수리 접수·기사 배정·방문 예약·결제·캐시 충전이 처리되지 않습니다/);
  assert.match(guide,/집손봄 공식 수리단가의 10%/);
});

test('WORK357 entry is single and original home service catalogs remain intact',async()=>{
  const index=await read('index.html');
  assert.equal((index.match(/href="\.\/guide\.html"/g)||[]).length,1);
  assert.equal((index.match(/<section data-screen=/g)||[]).length,7);
  assert.equal((index.match(/class="hy-category"/g)||[]).length,9);
  assert.match(index,/href="\.\/customer\.html"/);
  assert.match(index,/href="\.\/worker\.html"/);
  assert.match(index,/href="\.\/construction\.html"/);
  assert.match(index,/href="\.\/repair-company\.html"/);
  assert.match(index,/connect-src 'none'/);
});
