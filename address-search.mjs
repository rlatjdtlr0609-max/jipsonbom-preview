import {buildAddressIndex,findAddresses} from './address-index.mjs';
const doc=document,form=doc.getElementById('address-form'),query=doc.getElementById('address-query'),results=doc.getElementById('address-results'),feedback=doc.getElementById('address-feedback');
let index,loading,composing=false,cycle=0,selected=null;
function show(){
 if(composing||!index)return;
 results.replaceChildren();selected=null;
 const q=query.value.trim();if(q.length<2){feedback.textContent='시·군·구 또는 읍·면·동 이름을 두 글자 이상 입력하세요.';return;}
 if(!/^[가-힣\s0-9]+$/u.test(q)||/\d{3,}|\d\s*$/.test(q)){feedback.textContent='읍·면·동만 입력하세요. 번지·동호수는 입력하지 마세요.';return;}
 const rows=findAddresses(index,q);feedback.textContent=rows.length?'검색 결과 '+rows.length+'개. 해당 지역을 눌러 선택하세요.':'일치하는 지역이 없습니다. 시·군·구 또는 읍·면·동 이름을 확인하세요.';
 for(const row of rows){
  const li=doc.createElement('li'),btn=doc.createElement('button');btn.type='button';btn.textContent=row.label;btn.className='guide-link secondary';
  btn.addEventListener('click',()=>{selected=row.label;query.value=selected;results.replaceChildren();feedback.textContent='선택한 지역: '+selected;query.focus();});li.append(btn);results.append(li);
 }
}
async function load(){
 if(index||loading)return;
 const n=++cycle;loading=true;feedback.textContent='공식 지역 목록을 불러오는 중입니다.';
 try{
  const r=await fetch('./address-regions-20261111.json',{credentials:'omit',redirect:'error',cache:'force-cache',signal:AbortSignal.timeout(8500)});
  if(!r.ok)throw Error('CATALOG');const next=buildAddressIndex(await r.json());if(n!==cycle)return;index=next;show();
 }catch{if(n===cycle)feedback.textContent='지역 목록을 불러오지 못했습니다. 주소 찾기 버튼으로 다시 시도해 주세요.';}
 finally{if(n===cycle)loading=false;}
}
form.addEventListener('submit',e=>{e.preventDefault();if(!composing){if(index)show();else void load();}});
query.addEventListener('compositionstart',()=>{composing=true;});
query.addEventListener('compositionend',()=>{composing=false;show();});
query.addEventListener('input',e=>{if(!e.isComposing)show();});
window.addEventListener('pagehide',()=>{cycle++;loading=false;selected=null;form.reset();results.replaceChildren();feedback.textContent='';});
