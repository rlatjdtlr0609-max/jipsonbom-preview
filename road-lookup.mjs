import {buildAddressIndex} from './address-index.mjs';
import {regionCandidates} from './road-region-candidates.mjs';
const SDK='https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const get=id=>document.getElementById(id);
const open=get('open-road'),close=get('close-road'),box=get('road-widget'),message=get('road-message'),result=get('road-result'),choices=get('road-choices');
let kit,epoch=0,cat;
function catalog(){
 return cat??=(fetch('./address-regions-20261111.json',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)})
 .then(r=>{if(!r.ok)throw Error('CATALOG');return r.json();}).then(buildAddressIndex).catch(e=>{cat=null;throw e;}));
}
const constructor=()=>typeof window.daum?.Postcode==='function'?window.daum.Postcode:typeof window.kakao?.Postcode==='function'?window.kakao.Postcode:null;
function load(){
 const known=constructor();if(known)return Promise.resolve(known);
 if(!kit)kit=new Promise((ok,fail)=>{
  const s=document.createElement('script');
  const finish=(err)=>{clearTimeout(watch);if(err){s.remove();fail(err);}else ok(constructor());};
  const watch=setTimeout(()=>finish(Error('TIMEOUT')),8000);
  s.src=SDK;s.referrerPolicy='no-referrer';
  s.onload=()=>finish(constructor()?null:Error('UNAVAILABLE'));
  s.onerror=()=>finish(Error('UNAVAILABLE'));
  document.head.append(s);
 }).catch(e=>{kit=null;throw e;});
 return kit;
}
function reset(text='',focus=false){
 epoch++;box.replaceChildren();choices.replaceChildren();result.textContent='';message.textContent=text;
 close.hidden=true;open.disabled=false;if(focus)open.focus();
}
const validRoad=s=>typeof s==='string'&&s.trim().length>0&&s.length<=180&&!/[\x00-\x1f\x7f<>]/.test(s);
open.addEventListener('click',async()=>{
 const n=++epoch;box.replaceChildren();choices.replaceChildren();result.textContent='';open.disabled=true;close.hidden=false;message.textContent='카카오 주소 검색창을 여는 중입니다.';
 try{
  const Postcode=await load();if(n!==epoch)return;
  new Postcode({width:'100%',height:'100%',hideMapBtn:true,oncomplete(data){
   if(n!==epoch)return;
   const road=data?.roadAddress,zip=data?.zonecode; reset('',true);
   if(!validRoad(road)||typeof zip!=='string'||!/^[0-9]{5}$/.test(zip)){
    message.textContent='도로명과 우편번호가 함께 있는 검색 결과를 선택해 주세요.';return;
   }
   result.textContent=road.trim()+' · 우편번호 '+zip;
   message.textContent='도로명은 접수로 전달하지 않습니다. 공식 읍·면·동 후보를 확인합니다.';
   const revision=epoch;
   void catalog().then(index=>{
    if(revision!==epoch)return;
    const rows=regionCandidates(index,data);
    if(!rows.length){message.textContent='행정동 후보를 확인하지 못했습니다. 접수 화면에서 지역명을 직접 선택해 주세요.';return;}
    message.textContent='실제 행정동을 직접 고르면 해당 지역만 비회원 수리접수 화면에 반영됩니다.';
    for(const row of rows){
     const li=document.createElement('li'),a=document.createElement('a');
     a.className='guide-link secondary';a.href='https://jipsonbom-staging.pages.dev/guest-intake#region='+row.id;
     a.textContent=row.label+' 선택하고 수리접수 화면 열기';li.append(a);choices.append(li);
    }
   }).catch(()=>{if(revision===epoch)message.textContent='행정동 목록을 불러오지 못했습니다. 접수에서 지역을 직접 선택해 주세요.';});
  }}).embed(box);
  if(n===epoch)message.textContent='도로명 또는 건물명으로 검색하세요.';
 }catch{if(n===epoch)reset('카카오 주소 검색을 열지 못했습니다. 행정안전부 주소 검색을 이용하세요.',true);}
 finally{if(n===epoch)open.disabled=false;}
});
close.addEventListener('click',()=>reset('검색을 닫았습니다.',true));
window.addEventListener('pagehide',()=>reset());
