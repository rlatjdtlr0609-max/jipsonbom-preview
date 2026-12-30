import {repairWidgetLayout} from './road-widget-layout-v942.mjs';
import {buildAddressIndex} from './address-index.mjs';
import {regionCandidates,preferredRegion,matchingRegions} from './road-region-candidates.mjs?v=work867-20261225';
const host='https://jipsonbom-staging.pages.dev',sdk='https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const bridge=location.hash.match(/^#bridge=([a-f0-9-]{36})(&repair=1)?$/),nonce=bridge?.[1],repair=bridge?.[2]==='&repair=1';
const get=id=>document.getElementById(id);
const open=get('open-road'),close=get('close-road'),box=get('road-widget'),msg=get('road-message'),result=get('road-result'),choices=get('road-choices');
if(nonce)history.replaceState(null,'',location.pathname);
if(repair&&nonce){
 document.querySelector('.road-short-note').textContent='검색어는 카카오가 처리합니다. 도로명 주소와 공식 읍·면·동을 수리 문의 화면에 전달합니다.';
 const privacy=document.querySelector('.road-privacy-details p');
 if(privacy)privacy.textContent='동·층·호는 카카오 검색창에 입력하지 마세요. 선택한 도로명 주소와 공식 읍·면·동을 수리 문의 화면에 전달합니다. 상세주소는 문의 화면에서 선택 입력하며, 별도 동의 없이는 주소를 보관하지 않습니다. 기사 제공은 별도 확인과 동의가 필요합니다. 우편번호는 전달하지 않습니다.';
}
let epoch=0,kit,cat,layout=null;
const bridgeSend=(type,payload)=>{if(nonce&&window.parent!==window)window.parent.postMessage({type,nonce,...payload},host);};
const emitState=state=>bridgeSend('jsb.address-state.v2',{state});
let previousHeight=0,pendingSize=0;
function emitSize(){if(!nonce||window.parent===window)return;cancelAnimationFrame(pendingSize);pendingSize=requestAnimationFrame(()=>{
 const main=document.querySelector('main');if(!main)return;
 const height=Math.ceil(Math.max(main.scrollHeight,main.getBoundingClientRect().bottom-main.getBoundingClientRect().top)+16);
 if(height!==previousHeight&&height>=100&&height<=4000){previousHeight=height;bridgeSend('jsb.address-size.v2',{height});}
});}
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(emitSize);const main=document.querySelector('main');if(main)observer.observe(main);}
window.addEventListener('resize',emitSize,{passive:true});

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
 return cat??=((async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{const r=await fetch('./address-regions-20261111.json',{credentials:'omit',redirect:'error',signal:controller.signal});if(!r.ok)throw Error('CATALOG');return buildAddressIndex(await r.json());}
  finally{clearTimeout(timer);}
 })().catch(e=>{cat=null;throw e;}));
}
function reset(text=''){epoch++;layout?.stop();layout=null;box.replaceChildren();box.style.removeProperty("height");choices.replaceChildren();result.textContent='';msg.textContent=text;close.hidden=true;open.disabled=false;}
async function selected(d,n){
 if(n!==epoch)return;n=++epoch;layout?.stop();layout=null;box.replaceChildren();box.style.removeProperty("height");choices.replaceChildren();result.textContent='';
 const typed=typeof d?.roadAddress==='string'&&d.roadAddress.length<=180&&!/[\x00-\x1f\x7f<>]/.test(d.roadAddress)?d.roadAddress.trim():'';
 if(typed)result.textContent=typed+(typeof d.zonecode==='string'&&/^\d{5}$/.test(d.zonecode)?' · 우편번호 '+d.zonecode:'');
 try{
  const rows=regionCandidates(await catalog(),d);if(n!==epoch)return;
  if(!rows.length){msg.textContent='검색 결과 없음. 해당 행정동 후보를 확인하지 못했습니다. 창을 닫고 접수 화면에서 읍·면·동을 직접 검색해 주세요.';return;}
  const preferred=preferredRegion(rows,d);
  msg.textContent=preferred?'선택한 도로명과 일치하는 행정동을 기본 선택했습니다. 그대로 이용하거나 다른 행정동을 선택하세요.':(repair?'실제 행정동을 골라 주세요. 선택된 도로명 주소만 문의 화면에 전달합니다.':'실제 행정동을 골라 주세요. 도로명·건물번호·우편번호는 접수로 보내지 않습니다.');
  const matched=matchingRegions(rows,d);
  const others=rows.filter(row=>!matched.includes(row));
  const addRow=(row,list)=>{

   const li=document.createElement('li'),b=document.createElement('button');const recommended=row===preferred;b.className=recommended?'guide-link road-preferred':'guide-link secondary';b.type='button';b.textContent=recommended?'기본 선택 · '+row.label+' 확인':row.label+' 선택';li.append(b);list.append(li);
   b.addEventListener('click',()=>{
    if(n!==epoch||!nonce||window.parent===window)return;
    const message=repair&&typed.length>=2?{type:'jsb.address-location.v2',nonce,code:row.id,road:typed}:{type:'jsb.address-region.v1',nonce,code:row.id};window.parent.postMessage(message,host);
    reset('선택한 읍·면·동을 접수 화면에 반영했습니다.');
   });
  }
  for(const row of matched)addRow(row,choices);
  if(others.length){
   const li=document.createElement('li'),details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');
   summary.textContent='다른 행정동 보기 ('+others.length+'개)';list.className='road-other-choices';
   for(const row of others)addRow(row,list);details.append(summary,list);li.append(details);choices.append(li);
  }
  choices.querySelector('button')?.focus();emitSize();
 }catch{if(n===epoch)msg.textContent='행정동 목록을 불러오지 못했습니다. 접수 화면에서 읍·면·동을 직접 검색해 주세요.';}
}
async function openRoad(){
 if(!nonce||window.parent===window)return;
 reset();emitState('loading');const n=epoch;close.hidden=false;open.disabled=true;msg.textContent='카카오 주소 검색창을 여는 중입니다.';
 try{
  const Postcode=await load();if(n!==epoch)return;
  layout=repairWidgetLayout(box,()=>n===epoch,()=>{emitState('ready');emitSize();},()=>{
   if(n===epoch){reset('카카오 주소 검색에 연결하지 못했습니다. 접수에서 읍·면·동을 직접 검색하거나 다시 시도해 주세요.');emitState('error');emitSize();}
  });
  new Postcode({width:'100%',height:'100%',hideMapBtn:true,showMoreHName:true,onresize(size){if(n!==epoch)return;const h=Number(size?.height);if(Number.isFinite(h)&&h>0)box.style.height=Math.max(580,Math.min(2000,Math.ceil(h)+12))+'px';layout?.finish();emitSize();},onsearch:d=>{if(n!==epoch)return;msg.textContent=d?.count===0?'검색 결과 없음. 도로명이나 건물명을 다시 확인해 주세요.':'도로명 또는 건물명으로 검색하세요.';},oncomplete:d=>void selected(d,n)}).embed(box);
  msg.textContent='도로명 또는 건물명으로 검색하세요.';
 }catch{if(n===epoch){reset('카카오 주소 검색이 열리지 않았습니다. 접수에서 기존 읍·면·동 검색을 이용하세요.');emitState('error');emitSize();}}
 finally{if(n===epoch)open.disabled=false;}
}
open.addEventListener('click',openRoad);
close.addEventListener('click',()=>{reset('검색을 닫았습니다.');emitState('closed');emitSize();});
window.addEventListener('pagehide',()=>{reset();cancelAnimationFrame(pendingSize);});
if(!nonce||window.parent===window){open.disabled=true;msg.textContent='접수 화면의 주소 찾기 버튼을 통해 이용하세요.';}else{window.parent.postMessage({type:'jsb.address-ready.v1',nonce},host);emitSize();void openRoad();}
