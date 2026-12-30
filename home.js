'use strict';
// WORK385 public HOME-only interactions. Offline and synthetic: no fetch, auth,
// customer data, third-party code, storage, bookings, wallet or payment.
(() => {
 const search=document.getElementById('hySearch');
 const query=document.getElementById('hyQuery');
 const status=document.getElementById('work365-public-status');
 const clearButton=document.getElementById('work385-search-clear');
 const resultList=document.getElementById('work850-search-results');
 // The sticky header can wrap on narrow or zoomed screens. Measure its actual
 // rendered height before internal anchor navigation; close an open menu so
 // the anchored heading is never covered by the floating menu.
 const header=document.querySelector('.w855-header'),menu=header?.querySelector('.w855-menu');
 const updateAnchorOffset=()=>{
  if(header)document.body.style.setProperty('--w867-anchor-offset',(Math.ceil(header.getBoundingClientRect().height)+14)+'px');
 };
 updateAnchorOffset();
 if(header&&typeof ResizeObserver==='function')new ResizeObserver(updateAnchorOffset).observe(header);
 const closeMenu=({restoreFocus=false}={})=>{
  if(!menu?.open)return;
  menu.open=false;
  if(restoreFocus)menu.querySelector('summary')?.focus();
  updateAnchorOffset();
 };
 document.addEventListener('click',event=>{
  const target=event.target;if(!(target instanceof Element))return;
  if(target.closest('a[href^="#"]')){closeMenu();updateAnchorOffset();return;}
  if(menu?.open&&!menu.contains(target))closeMenu();
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menu?.open){event.preventDefault();closeMenu({restoreFocus:true});}
 });
 // Close on page movement, not when the user scrolls the menu's own list.
 let lastPageY=window.scrollY;
 window.addEventListener('scroll',()=>{
  const y=window.scrollY;if(menu?.open&&Math.abs(y-lastPageY)>=4)closeMenu();
  lastPageY=y;
 },{passive:true});
 window.addEventListener('hashchange',()=>closeMenu());

 const catalogRoot=document.querySelector('[data-jsb-repair-catalog="home"]');
 const faqButton=document.getElementById('work385-faq-toggle');
 const faqItems=[...document.querySelectorAll('#help-center .jsb-faq details')];
 const inlineDetail=document.getElementById("work888-category-detail");
 const cards=[...document.querySelectorAll('#screen [data-screen="home"] [data-cat]')]
  .filter(card=>card.dataset.cat!=='전문 기사'); // separately linked technician guide; eight public repair categories
 const categories=new Set(cards.map(card=>card.dataset.cat));
 cards.forEach((card,i)=>{card.style.order=String((i+1)*10);card.setAttribute('aria-controls','work888-category-detail');card.setAttribute('aria-expanded','false');});
 let selectedCategory='';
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
 // The representative cards and the 19-category catalog use different names
 // for the same pipe/drain field; only official catalog entries count as links.
 const officialLabel=label=>label==='배관 점검'?'배수·누수 점검':label;
 aliases['배수·누수 점검']=['배관 점검',...aliases['배관 점검']];
 const clean=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('ko-KR').trim();
 const tokens=value=>clean(value).slice(0,80).split(/[\s,·/]+/u).filter(Boolean);
 // Require every search token in the same category or same catalog-item context.
 // Matching against a single concatenated string incorrectly rejects ordinary multiword searches.
 const matches=(words,fields)=>words.every(word=>fields.some(field=>clean(field).includes(word)));
 const tell=message=>{if(status)status.textContent=message;};
 const clearResults=()=>{
  if(resultList){resultList.replaceChildren();resultList.hidden=true;}
 };
 const catalogMatches=words=>{
  if(!words.length||!catalogRoot)return [];
  return [...catalogRoot.querySelectorAll('details.jsb-catalog-detail[id]')].flatMap(detail=>{
   const label=detail.querySelector('summary')?.textContent?.replace(/^\d+\.\s*/,'').trim();
   if(!label||!/^repair-[a-z][a-z0-9-]{1,23}$/.test(detail.id))return [];
   const fields=[label,...(aliases[label]||[])];
   const corresponding=cards.filter(card=>officialLabel(card.dataset.cat)===label);
   const cardMatch=corresponding.some(card=>matches(words,[label,card.dataset.cat,card.textContent,...(aliases[card.dataset.cat]||[]),...(aliases[label]||[])]));
   const itemNames=[...detail.querySelectorAll('li strong')].map(item=>item.textContent.trim()).filter(Boolean);
   const items=itemNames.filter(item=>matches(words,[...fields,item]));
   return (cardMatch||matches(words,fields)||items.length)?[{detail,label,items}]:[];
  });
 };
 const renderResults=matches=>{
  clearResults();
  if(!resultList||!matches.length)return;
  const seen=new Set();
  for(const {detail,label,items} of matches){
   if(seen.has(detail.id))continue;seen.add(detail.id);
   const li=document.createElement('li'),a=document.createElement('a');
   a.href='#'+detail.id;a.textContent=label+' 예상 공임 보기'+(items.length?' · '+items.slice(0,2).join(' / '):'');
   a.addEventListener('click',()=>{detail.open=true;});
   li.append(a);resultList.append(li);
  }
  resultList.hidden=false;
 };
 const estimateTitle=document.getElementById('estimate-title'),estimateItem=document.getElementById('w855-estimate-item'),estimatePrice=document.getElementById('w855-estimate-price'),estimateLink=document.getElementById('w855-estimate-link'),estimateDetail=document.getElementById('w855-estimate-detail');
 const renderEstimate=(label='')=>{
  if(!estimateTitle||!estimateItem||!estimatePrice||!estimateLink||!estimateDetail)return;
  const details=[...catalogRoot?.querySelectorAll('details.jsb-catalog-detail[id]')||[]];
  const detail=label?details.find(x=>x.querySelector('summary')?.textContent.replace(/^\d+\.\s*/,'').trim()===officialLabel(label)):details[0];
  if(!detail||!/^repair-[a-z][a-z0-9-]{1,23}$/.test(detail.id)){
   estimateTitle.textContent=label||'수리 분야를 선택해 주세요';estimateItem.textContent='확인된 공임 목록을 불러오는 중이거나 표시할 항목이 없습니다.';estimatePrice.textContent='공임 확인';estimateLink.href='https://jipsonbom-staging.pages.dev/guest-intake';estimateDetail.href='#price-guide';return;
  }
  const name=detail.querySelector('summary').textContent.replace(/^\d+\.\s*/,'').trim();
  const rows=[...detail.querySelectorAll('li')]; const li=(detail.id==='repair-faucet'?rows.find(x=>x.querySelector('strong')?.textContent==='싱크대 수전 교체'):null)||rows.find(x=>x.querySelector('strong')&&x.querySelector('span')?.textContent.includes('원'))||detail.querySelector('li:has(strong)');
  estimateTitle.textContent=name;estimateItem.textContent=li?.querySelector('strong')?.textContent||'작업 범위 확인';
  const ordinary=li?.querySelector('span')?.textContent.replace(/^\s*·\s*/,'')||'별도 견적';
  const pilot=Number(li?.querySelector('[data-pilot-price]')?.dataset.pilotPrice);
  estimatePrice.textContent=Number.isSafeInteger(pilot)&&pilot>=1000?'광명 일직동 시범 '+new Intl.NumberFormat('ko-KR').format(pilot)+'원 · '+ordinary:ordinary;
  estimateDetail.href='#'+detail.id;estimateLink.href='https://jipsonbom-staging.pages.dev/guest-intake?repair='+encodeURIComponent(detail.id.slice(7));
 };
 estimateDetail?.addEventListener('click',()=>{const a=document.getElementById(estimateDetail.hash.slice(1));if(a?.tagName==='DETAILS')a.open=true;});
 for(const b of document.querySelectorAll('[data-w855-query]'))b.addEventListener('click',()=>{if(query){query.value=b.dataset.w855Query;filter();query.focus();}});
 const renderChosen=()=>{
  renderEstimate(selectedCategory);
  if(!inlineDetail)return;
  inlineDetail.hidden=!selectedCategory;inlineDetail.replaceChildren();
  if(!selectedCategory)return;
  const label=officialLabel(selectedCategory);
  const row=cards.findIndex(card=>card.dataset.cat===selectedCategory)+1;
  inlineDetail.style.setProperty('--w888-pc-order',String(Math.ceil(row/4)*40+1));
  inlineDetail.style.setProperty('--w888-mobile-order',String(Math.ceil(row/2)*20+1));
  const detail=catalogMatches(tokens(label)).find(x=>x.label===label)?.detail;
  const title=document.createElement('h3');title.textContent=label+' 상세 예상 공임';inlineDetail.append(title);
  const items=detail?.querySelector('ul');if(items)inlineDetail.append(items.cloneNode(true));
  else{const p=document.createElement('p');p.textContent='현재 상세 공임을 불러오고 있습니다. 확인되지 않은 금액은 표시하지 않습니다.';inlineDetail.append(p);}
  const links=detail?.querySelector('.jsb-catalog-links');if(links)inlineDetail.append(links.cloneNode(true));
 };
 const resetSelection=()=>{
  for(const card of cards){card.classList.remove('work385-selected','work888-search-match');card.setAttribute('aria-pressed','false');card.setAttribute('aria-expanded','false');}
 };
 const allCategories=()=>{
  selectedCategory='';
  if(query)query.value='';
  for(const card of cards)card.hidden=false;
  resetSelection();clearResults();renderChosen();
  tell('전체 수리분야 '+categories.size+'개를 표시합니다. 수리 문의는 비회원 수리접수 메뉴를 이용하세요.');
 };
 const filter=()=>{
  selectedCategory='';renderChosen();
  const words=tokens(query?.value),term=words.length>0;
  resetSelection();
  const catalog=catalogMatches(words),catalogLabels=new Set(catalog.map(x=>x.label));
  const catalogReady=!!catalogRoot?.querySelector('details.jsb-catalog-detail');
  const matched=new Set();
  for(const card of cards){
   const label=card.dataset.cat;
   const fields=[label,card.textContent,...(aliases[label]||[])];
   const visible=!term||catalogLabels.has(officialLabel(label))||(!catalogReady&&matches(words,fields));
   card.hidden=false;
   card.classList.toggle('work888-search-match',term&&visible);
   if(term&&visible)matched.add(label);
  }
  renderResults(catalog);
  const found=new Set(catalog.map(x=>x.detail.id));
  // An unmatched search must not leave the representative service area blank.
  if(term&&!found.size&&(catalogReady||!matched.size))for(const card of cards)card.hidden=false;
  tell(!term?'전체 대표 수리분야 '+categories.size+'개를 표시합니다. 아래 전체 19개 수리 분야 및 예상 공임도 확인하세요.':
   found.size?'검색 결과: '+found.size+'개 수리분야. 일치 분야를 강조하고 모든 대표 분야를 유지합니다.':
   catalogRoot&&!catalogReady?(matched.size?'대표 분야를 찾았습니다. 상세 공임 목록이 준비되면 검색 결과와 링크를 확인할 수 있습니다.':'대표 검색 결과는 없지만 아래 대표 분야는 계속 표시됩니다. 상세 공임 목록이 준비되면 검색 결과를 다시 확인할 수 있습니다.'):
   '일치하는 수리분야가 없습니다. 아래 대표 분야는 계속 표시됩니다. 다른 검색어를 입력하거나 전체 보기를 선택하세요.');
  if(clearButton)clearButton.disabled=!clean(query?.value);
 };
 if(search&&query&&status){
  search.addEventListener('submit',event=>{event.preventDefault();filter();});
  query.addEventListener('input',filter);
  query.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();allCategories();filter();}
  });
  clearButton?.addEventListener('click',()=>{allCategories();filter();query.focus();});
  if(catalogRoot&&typeof MutationObserver==='function'){
   const observer=new MutationObserver(()=>{if(tokens(query.value).length)filter();else renderChosen();});
   observer.observe(catalogRoot,{childList:true,subtree:true});
  }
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
   clearResults();
   const alreadySelected=target.classList.contains('work385-selected');
   resetSelection();
   for(const card of cards){
    const match=card.dataset.cat===selected;
    card.hidden=false;
    card.classList.toggle('work385-selected',!alreadySelected&&match);
    card.setAttribute('aria-pressed',String(!alreadySelected&&match));
    card.setAttribute('aria-expanded',String(!alreadySelected&&match));
   }
   selectedCategory=alreadySelected?'':selected;
   renderChosen();
   if(clearButton)clearButton.disabled=alreadySelected;
   tell(alreadySelected?'전체 수리분야를 표시합니다. 비회원 수리접수 메뉴에서 문의를 등록할 수 있습니다.':
    selected+' 분야를 선택했습니다. 다른 대표 분야도 계속 표시됩니다. 카드 아래 상세 공임과 예상 비용 안내를 확인하세요. 비회원 글 문의는 가능하며 실제 방문 예약은 서비스 운영지역, 승인 기사, 실제 일정 및 고객·기사 수락 조건을 충족해야 합니다.');
   return;
  }
  if(target.hasAttribute('data-public-notice')){
   event.preventDefault();
   tell('현재는 메인 서비스 안내 페이지입니다. 수리 문의 및 고객 가입은 전용 화면에서 이용할 수 있습니다. 사진 첨부와 견적·예약은 표시된 업무·운영 조건에 따릅니다. 온라인 PG결제와 기사 캐시 충전·차감은 베타 운영에서 비활성입니다.');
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
