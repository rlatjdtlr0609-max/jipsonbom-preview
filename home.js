'use strict';
// WORK365 public home candidate: strictly offline navigation and category lookup.
// No server requests, credentials, booking, payment, wallet, session or storage.
const search=document.getElementById('hySearch');
const query=document.getElementById('hyQuery');
const status=document.getElementById('work365-public-status');
const cards=[...document.querySelectorAll('[data-screen="home"] .hy-category[data-cat]')];
const info=message=>{if(status)status.textContent=message;};

if(search&&query&&status){
 search.addEventListener('submit',event=>{
  event.preventDefault();
  const term=query.value.trim().slice(0,80);
  let shown=0;
  for(const card of cards){
   const matches=!term||card.textContent.includes(term)||card.dataset.cat.includes(term);
   card.hidden=!matches;
   if(matches)shown++;
  }
  info(term?('서비스 분야 '+shown+'개가 검색됐습니다. 현재는 안내 미리보기입니다.'):
   '전체 수리 서비스 분야를 표시합니다. 실제 수리접수는 제공하지 않습니다.');
 });
}

document.addEventListener('click',event=>{
 const target=event.target.closest('[data-cat],[data-public-notice],[data-go="home"][data-scroll]');
 if(!target)return;
 if(target.hasAttribute('data-cat')){
  event.preventDefault();
  info(target.dataset.cat+' 서비스는 현재 소개 미리보기 중입니다. 실제 수리접수·예약은 제공하지 않습니다.');
  status?.scrollIntoView({block:'nearest',behavior:'auto'});
  return;
 }
 if(target.hasAttribute('data-public-notice')){
  event.preventDefault();
  info('현재는 메인 화면 검수용 미리보기입니다. 실제 회원가입·사진접수·견적·예약·결제는 제공하지 않습니다.');
  status?.scrollIntoView({block:'nearest',behavior:'auto'});
  return;
 }
 if(target.dataset.scroll){
  const section=document.getElementById(target.dataset.scroll);
  if(section){
   event.preventDefault();
   section.scrollIntoView({block:'start',behavior:'auto'});
  }
 }
});
