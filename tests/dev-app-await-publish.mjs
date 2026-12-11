// Wait for published QA files to exactly match current Git checkout before
// testing live HTML and DEV API. Read-only, no credentials/SMS/PG/database writes.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const BASE='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/dev-app/';
const paths=['index.html','work391-dev.js','work391/dev-auth-rest.mjs',
 'work376/auth-client.mjs'];
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const expected=new Map();
for(const path of paths){
 expected.set(path,sha(await readFile(new URL('../dev-app/'+path,import.meta.url))));
}
const deadline=Date.now()+180000;
let attempt=0;
let reason='not yet checked';
do{
 attempt++;
 const failures=[];
 for(const path of paths){
  try{
   const url=BASE+path+'?qa_sha='+encodeURIComponent(process.env.GITHUB_SHA||'local')+'-'+attempt;
   const response=await fetch(url,{redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(12000)});
   if(response.status!==200)throw Error('HTTP '+response.status);
   const actual=sha(Buffer.from(await response.arrayBuffer()));
   if(actual!==expected.get(path))failures.push(path+':stale content');
  }catch(error){
   failures.push(path+':'+String(error).slice(0,100));
  }
 }
 if(failures.length===0){
  console.log('LIVE_DEV_QA_PUBLISHED_SOURCE_MATCH',{
   attempts:attempt,assetCount:paths.length,commit:process.env.GITHUB_SHA||'local'
  });
  process.exit(0);
 }
 reason=failures.join('; ');
 console.log('LIVE_DEV_QA_PROPAGATION_PENDING',attempt,reason);
 if(Date.now()+5000<deadline)await new Promise(resolve=>setTimeout(resolve,5000));
}while(Date.now()<deadline);
console.error('DEV QA site did not publish matching source:',reason);
process.exit(1);
