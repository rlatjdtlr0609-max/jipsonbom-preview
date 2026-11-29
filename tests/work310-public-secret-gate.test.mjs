import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const read=async(name)=>readFile(join(root,name),'utf8');
const pages=['index.html','customer.html','worker.html','repair-company.html','construction.html','admin.html'];
const scripts=['role-pages.js','work218-public-preflight.js','work319-local-image-privacy.js','work214-cash-preview.js','work226-service-coverage.js','work240-accessibility.js','admin.js'];
const sensitive=[
 {code:'SUPABASE_SECRET',regex:/sb_secret_[A-Za-z0-9_-]{12,}/i},
 {code:'LEGACY_SERVICE_ROLE',regex:/\bservice[_-]?role[_-]?key\s*[:=]\s*['"][A-Za-z0-9_.-]{20,}['"]/i},
 {code:'PRIVATE_KEY',regex:/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/},
 {code:'GITHUB_PAT',regex:/\bgh[pousr]_[A-Za-z0-9]{25,}/},
 {code:'AWS_ACCESS_KEY',regex:/AKIA[0-9A-Z]{16}/},
 {code:'RAW_SUPABASE_JWT',regex:/\beyJ[A-Za-z0-9_-]{30,}\.eyJ[A-Za-z0-9_-]{40,}\.[A-Za-z0-9_-]{20,}/}
];
test('WORK310 six public static routes have strict launch-blocking headers',async()=>{
 for(const path of pages){
  const html=await read(path);
  assert.match(html,/name="robots" content="noindex,nofollow(?:[,\"])/,path);
  assert.match(html,/name="referrer" content="no-referrer"/,path);
  assert.match(html,/Content-Security-Policy/,path);
  assert.match(html,/base-uri 'none'/,path);
  if(path!=='admin.html'){
   assert.match(html,/connect-src 'none'/,path);
   assert.match(html,/form-action 'none'/,path);
  }
  assert.doesNotMatch(html,/<script\b[^>]*src=["']https?:\/\//i,path+' externally controlled scripts');
 }
});
test('WORK310 no restricted tokens or service keys in public source',async()=>{
 for(const path of [...pages,...scripts]){
  const src=await read(path);
  for(const rule of sensitive)assert.doesNotMatch(src,rule.regex,path+':'+rule.code);
 }
});
test('WORK310 customer and worker restricted business actions remain in preview-only mode',async()=>{
 const [customer,worker,media,privacy]=await Promise.all([
  read('customer.html'),read('worker.html'),read('work218-public-preflight.js'),read('work319-local-image-privacy.js')
 ]);
 assert.match(customer,/실제 인증·접수·결제는 불가/);
 assert.match(worker,/실제 인증·접수·결제는 불가/);
 for(const [id,src] of [['media',media],['privacy',privacy]]){
  assert.doesNotMatch(src,/\b(?:fetch|XMLHttpRequest|sendBeacon)\s*\(/,id+' must not transmit');
  assert.doesNotMatch(src,/\b(?:localStorage|sessionStorage|indexedDB)\b/,id+' must not persist');
 }
 assert.match(customer,/work319-local-image-privacy.js/);
});
