const SDK='https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const get=id=>document.getElementById(id);
const open=get('open-road'),close=get('close-road'),box=get('road-widget'),message=get('road-message'),result=get('road-result');
let kit,epoch=0;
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
 epoch++;box.replaceChildren();result.textContent='';message.textContent=text;
 close.hidden=true;open.disabled=false;if(focus)open.focus();
}
const validRoad=s=>typeof s==='string'&&s.trim().length>0&&s.length<=180&&!/[\x00-\x1f\x7f<>]/.test(s);
open.addEventListener('click',async()=>{
 const n=++epoch;box.replaceChildren();result.textContent='';open.disabled=true;close.hidden=false;message.textContent='카카오 주소 검색창을 여는 중입니다.';
 try{
  const Postcode=await load();if(n!==epoch)return;
  new Postcode({width:'100%',height:'100%',hideMapBtn:true,oncomplete(data){
   if(n!==epoch)return;
   const road=data?.roadAddress,zip=data?.zonecode; reset('',true);
   if(!validRoad(road)||typeof zip!=='string'||!/^[0-9]{5}$/.test(zip)){
    message.textContent='도로명과 우편번호가 함께 있는 검색 결과를 선택해 주세요.';return;
   }
   result.textContent=road.trim()+' · 우편번호 '+zip;
   message.textContent='선택한 결과입니다. 집손봄 접수로 전달하지 않았습니다.';
  }}).embed(box);
  if(n===epoch)message.textContent='도로명 또는 건물명으로 검색하세요.';
 }catch{if(n===epoch)reset('카카오 주소 검색을 열지 못했습니다. 행정안전부 주소 검색을 이용하세요.',true);}
 finally{if(n===epoch)open.disabled=false;}
});
close.addEventListener('click',()=>reset('검색을 닫았습니다.',true));
window.addEventListener('pagehide',()=>reset());
