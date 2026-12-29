import {buildAddressIndex,findAddresses} from './address-index.mjs';
const copy=document.getElementById('address-copy'),intake=document.getElementById('address-intake');
const doc=document,form=doc.getElementById('address-form'),query=doc.getElementById('address-query'),results=doc.getElementById('address-results'),feedback=doc.getElementById('address-feedback');
let index,loading,composing=false,cycle=0,selected=null,editRev=0;
function clearSelection(){selected=null;editRev++;copy.hidden=true;copy.disabled=false;intake.hidden=true;intake.removeAttribute('href');}
copy.addEventListener('click',async()=>{
 const value=selected, rev=editRev;
 if(!value||query.value!==value||copy.hidden||copy.disabled)return;
 copy.disabled=true;
 try{await navigator.clipboard.writeText(value);if(editRev===rev)feedback.textContent='지역명 복사 완료: '+value;}
 catch{if(editRev===rev)feedback.textContent='복사하지 못했습니다. 입력 칸의 선택한 지역명을 직접 복사하세요.';}
 finally{if(editRev===rev)copy.disabled=false;}
});
function show(){
 if(composing||!index)return;
 results.replaceChildren();clearSelection();feedback.removeAttribute('data-empty-result');
 const q=query.value.trim();if(q.length<2){feedback.textContent='시·군·구 또는 읍·면·동 이름을 두 글자 이상 입력하세요.';return;}
 if(!/^[가-힣\s0-9]+$/u.test(q)||/\d{3,}|\d\s*$/.test(q)){feedback.textContent='읍·면·동만 입력하세요. 번지·동호수는 입력하지 마세요.';return;}
 const rows=findAddresses(index,q);feedback.textContent=rows.length?'검색 결과 '+rows.length+'개. 해당 지역을 눌러 선택하세요.':'검색 결과 없음. 일치하는 지역이 없습니다. 시·군·구 또는 읍·면·동 이름을 확인하세요.';
 feedback.toggleAttribute('data-empty-result',rows.length===0);
 for(const row of rows){
  const li=doc.createElement('li'),btn=doc.createElement('button');btn.type='button';btn.textContent=row.label;btn.className='guide-link secondary';
  btn.addEventListener('click',()=>{selected=row.label;editRev++;query.value=selected;results.replaceChildren();copy.hidden=false;copy.disabled=false;intake.href='https://jipsonbom-staging.pages.dev/guest-intake#region='+row.id;intake.hidden=false;feedback.textContent='선택한 지역: '+selected;query.focus();});li.append(btn);results.append(li);
 }
}
async function load(){
 if(index||loading)return;
 const n=++cycle;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);loading=true;feedback.removeAttribute('data-empty-result');feedback.textContent='공식 지역 목록을 불러오는 중입니다.';
 try{
  const r=await fetch('./address-regions-20261111.json',{credentials:'omit',redirect:'error',cache:'force-cache',signal:controller.signal});
  if(!r.ok)throw Error('CATALOG');const next=buildAddressIndex(await r.json());if(n!==cycle)return;index=next;show();
 }catch{if(n===cycle)feedback.textContent='지역 목록을 불러오지 못했습니다. 지역 검색 버튼으로 다시 시도해 주세요.';}
 finally{clearTimeout(timer);if(n===cycle)loading=false;}
}
form.addEventListener('submit',e=>{e.preventDefault();if(!composing){if(index)show();else void load();}});
query.addEventListener('compositionstart',()=>{composing=true;clearSelection();results.replaceChildren();});
query.addEventListener('compositionend',()=>{composing=false;show();});
query.addEventListener('input',e=>{if(!e.isComposing)show();});
window.addEventListener('pagehide',()=>{cycle++;loading=false;clearSelection();form.reset();results.replaceChildren();feedback.removeAttribute('data-empty-result');feedback.textContent='';});
