import {buildAddressIndex} from './address-index.mjs';
import {regionCandidates} from './road-region-candidates.mjs';
const host='https://jipsonbom-staging.pages.dev',sdk='https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const nonce=location.hash.match(/^#bridge=([a-f0-9-]{36})$/)?.[1];
const get=id=>document.getElementById(id);
const open=get('open-road'),close=get('close-road'),box=get('road-widget'),msg=get('road-message'),result=get('road-result'),choices=get('road-choices');
if(nonce)history.replaceState(null,'',location.pathname);
let epoch=0,kit,cat;
function api(){return window.kakao?.Postcode??window.daum?.Postcode;}
function load(){
 if(typeof api()==='function')return Promise.resolve(api());
 return kit??=(new Promise((ok,fail)=>{
  const s=document.createElement('script'),timer=setTimeout(()=>finish(false),8000);
  function finish(loaded){clearTimeout(timer);if(loaded&&typeof api()==='function')ok(api());else{s.remove();fail(Error('SDK'));}}
  s.src=sdk;s.referrerPolicy='no-referrer';s.onload=()=>finish(true);s.onerror=()=>finish(false);document.head.append(s);
 }).catch(e=>{kit=null;throw e;}));
}
function catalog(){
 return cat??=(fetch('./address-regions-20261111.json',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)})
 .then(r=>{if(!r.ok)throw Error('CATALOG');return r.json();}).then(buildAddressIndex).catch(e=>{cat=null;throw e;}));
}
function reset(text=''){epoch++;box.replaceChildren();choices.replaceChildren();result.textContent='';msg.textContent=text;close.hidden=true;open.disabled=false;}
async function selected(d,n){
 if(n!==epoch)return;box.replaceChildren();result.textContent='';
 const typed=typeof d?.roadAddress==='string'&&d.roadAddress.length<=180&&!/[\x00-\x1f\x7f<>]/.test(d.roadAddress)?d.roadAddress.trim():'';
 if(typed)result.textContent=typed+(typeof d.zonecode==='string'&&/^\d{5}$/.test(d.zonecode)?' · 우편번호 '+d.zonecode:'');
 try{
  const rows=regionCandidates(await catalog(),d);if(n!==epoch)return;
  if(!rows.length){msg.textContent='해당 행정동 후보를 확인하지 못했습니다. 창을 닫고 접수 화면에서 읍·면·동을 직접 검색해 주세요.';return;}
  msg.textContent='실제 행정동을 골라 주세요. 도로명·건물번호·우편번호는 접수로 보내지 않습니다.';
  for(const row of rows){
   const li=document.createElement('li'),b=document.createElement('button');b.className='guide-link secondary';b.type='button';b.textContent=row.label+' 선택';li.append(b);choices.append(li);
   b.addEventListener('click',()=>{
    if(n!==epoch||!nonce||window.parent===window)return;
    window.parent.postMessage({type:'jsb.address-region.v1',nonce,code:row.id},host);
    reset('선택한 읍·면·동을 접수 화면에 반영했습니다.');
   });
  }
  choices.querySelector('button')?.focus();
 }catch{if(n===epoch)msg.textContent='행정동 목록을 불러오지 못했습니다. 접수 화면에서 읍·면·동을 직접 검색해 주세요.';}
}
open.addEventListener('click',async()=>{
 if(!nonce||window.parent===window)return;
 reset();const n=epoch;close.hidden=false;open.disabled=true;msg.textContent='카카오 주소 검색창을 여는 중입니다.';
 try{
  const Postcode=await load();if(n!==epoch)return;
  new Postcode({width:'100%',height:'100%',hideMapBtn:true,showMoreHName:true,oncomplete:d=>void selected(d,n)}).embed(box);
  msg.textContent='도로명 또는 건물명으로 검색하세요.';
 }catch{if(n===epoch)reset('카카오 주소 검색이 열리지 않았습니다. 접수에서 기존 읍·면·동 검색을 이용하세요.');}
 finally{if(n===epoch)open.disabled=false;}
});
close.addEventListener('click',()=>reset('검색을 닫았습니다.'));
window.addEventListener('pagehide',()=>reset());
if(!nonce||window.parent===window){open.disabled=true;msg.textContent='접수 화면의 도로명으로 찾기 버튼을 통해 이용하세요.';}
