'use strict';
// WORK385 public HOME-only interactions. Offline and synthetic: no fetch, auth,
// customer data, third-party code, storage, bookings, wallet or payment.
(() => {
 const search=document.getElementById('hySearch');
 const query=document.getElementById('hyQuery');
 const status=document.getElementById('work365-public-status');
 const clearButton=document.getElementById('work385-search-clear');
 const faqButton=document.getElementById('work385-faq-toggle');
 const faqItems=[...document.querySelectorAll('#help-center .jsb-faq details')];
 const cards=[...document.querySelectorAll('#screen [data-screen="home"] [data-cat]')]
  .filter(card=>card.dataset.cat!=='전문 기사'); // separately linked technician guide; eight public repair categories
 const categories=new Set(cards.map(card=>card.dataset.cat));
 const aliases={
  '수전·배관':['수도','수도꼭지','누수','수전','싱크대','배수'],
  '욕실·변기':['화장실','변기','막힘','욕실'],
  '전기·조명':['led','전등','형광등','스위치','전구','조명'],
  '문·창호':['도어락','문손잡이','경첩','창문','방문'],
  '가구·설치':['선반','가구','벽걸이','설치'],
  '실리콘·방수':['코킹','틈새','곰팡이','실리콘'],
  '세탁기 연결':['세탁기','급수','호스'],
  '배관 점검':['배수','싱크대','배관','누수'],
  '전문 기사':['기사','작업자','전문가']
 };
 const clean=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('ko-KR').trim();
 const tell=message=>{if(status)status.textContent=message;};
 const resetSelection=()=>{
  for(const card of cards){card.classList.remove('work385-selected');card.removeAttribute('aria-pressed');}
 };
 const allCategories=()=>{
  if(query)query.value='';
  for(const card of cards)card.hidden=false;
  resetSelection();
  tell('전체 수리분야 '+categories.size+'개를 표시합니다. 수리 문의는 비회원 수리접수 메뉴를 이용하세요.');
 };
 const filter=()=>{
  const term=clean(query?.value).slice(0,80);
  resetSelection();
  const matched=new Set();
  for(const card of cards){
   const label=card.dataset.cat;
   const fields=[label,card.textContent,...(aliases[label]||[])].map(clean);
   const visible=!term||fields.some(field=>field.includes(term));
   card.hidden=!visible;
   if(visible)matched.add(label);
  }
  tell(!term?'전체 수리분야 '+categories.size+'개를 표시합니다. 비회원 수리접수 메뉴에서 문의를 등록할 수 있습니다.':
   matched.size?'검색 결과: '+matched.size+'개 수리분야. 선택하면 해당 분야의 안내를 볼 수 있습니다.':
   '일치하는 수리분야가 없습니다. 다른 검색어를 입력하거나 전체 보기를 선택하세요.');
  if(clearButton)clearButton.disabled=!term;
 };
 if(search&&query&&status){
  search.addEventListener('submit',event=>{event.preventDefault();filter();});
  query.addEventListener('input',filter);
  query.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();allCategories();filter();}
  });
  clearButton?.addEventListener('click',()=>{allCategories();filter();query.focus();});
 }
 faqButton?.addEventListener('click',()=>{
  if(!faqItems.length)return;
  const expand=faqItems.some(item=>!item.open);
  faqItems.forEach(item=>{item.open=expand;});
  faqButton.textContent=expand?'자주 묻는 질문 모두 접기':'자주 묻는 질문 모두 펼치기';
  faqButton.setAttribute('aria-expanded',String(expand));
 });
 document.addEventListener('click',event=>{
  const target=event.target.closest('[data-cat],[data-public-notice],[data-go="home"][data-scroll]');
  if(!target)return;
  if(target.hasAttribute('data-cat')){
   event.preventDefault();
   const selected=target.dataset.cat;
   if(!categories.has(selected))return;
   if(query)query.value='';
   const alreadySelected=target.classList.contains('work385-selected');
   for(const card of cards){
    const match=card.dataset.cat===selected;
    card.hidden=!alreadySelected&&!match;
    card.classList.toggle('work385-selected',!alreadySelected&&match);
    if(!alreadySelected&&match)card.setAttribute('aria-pressed','true');
    else card.removeAttribute('aria-pressed');
   }
   if(clearButton)clearButton.disabled=alreadySelected;
   tell(alreadySelected?'전체 수리분야를 표시합니다. 비회원 수리접수 메뉴에서 문의를 등록할 수 있습니다.':
    selected+' 분야를 선택했습니다. 아래 수리 서비스 안내를 확인하세요. 비회원 문의 접수는 가능하며 방문 예약은 준비 중입니다.');
   status?.scrollIntoView({block:'nearest',behavior:'auto'});
   return;
  }
  if(target.hasAttribute('data-public-notice')){
   event.preventDefault();
   tell('현재는 메인 서비스 안내 페이지입니다. 비회원 문의 접수는 전용 화면에서 가능하며 회원가입·사진접수·견적·예약·결제는 준비 중입니다.');
   status?.scrollIntoView({block:'nearest',behavior:'auto'});
   return;
  }
  if(target.dataset.scroll){
   const section=document.getElementById(target.dataset.scroll);
   if(section){
    event.preventDefault();
    section.scrollIntoView({block:'start',behavior:'auto'});
    if(section.hasAttribute('tabindex'))section.focus({preventScroll:true});
   }
  }
 });
})();
