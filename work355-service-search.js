/* WORK353~356: repair search uses the canonical home category buttons as its source.
 * No network, personal data, storage, backend writes, or duplicate intake form.
 */
'use strict';
(()=>{
 const root=document.querySelector('[data-screen="home"]');
 const form=root?.querySelector('#hySearch');
 const input=root?.querySelector('#hyQuery');
 const canonical=[...root?.querySelectorAll('#service-categories .hy-category[data-cat]')||[]];
 if(!root||!form||!input)return;
 const aliases=Object.freeze({
  '수전·배관':['수도꼭지','싱크대','싱크대누수','배관','배수구','누수','수도관','샤워기','주방수전','수전교체','물샘','하수구'],
  '욕실·변기':['욕실','변기','변기막힘','화장실','세면대','비데','욕조','양변기','변기수리'],
  '전기·조명':['전기','조명','전등','형광등','LED','led등','콘센트','스위치','차단기','전선','전구'],
  '문·창호':['창문','방문','도어','현관문','방충망','창호','문손잡이','도어락','문고리','문수리'],
  '가구·설치':['가구','선반','커튼','블라인드','가구조립','책상','의자','침대','조립'],
  '실리콘·방수':['실리콘','방수','곰팡이','줄눈','욕실실리콘','틈새','실리콘보수'],
  '세탁기 연결':['세탁기','세탁기설치','세탁기연결','급수호스','배수호스','세탁기호스'],
  '배관 점검':['배관점검','배관검사','배관내시경','악취','배수관점검','배관막힘','막힌배관']
 });
 const normalize=value=>typeof value==='string'?value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/[\s·•_.,\-\/()]+/g,''):'';
 const labels=canonical.map(item=>item.dataset.cat);
 const active=labels.filter(label=>label!=='전문 기사');
 const consistent=canonical.length===9&&new Set(labels).size===9&&active.length===8&&active.every(label=>Object.hasOwn(aliases,label));
 const make=(tag,text,className)=>{
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(className)el.className=className;
  return el;
 };
 const status=make('p','','hy-search-status');
 status.id='hySearchStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const options=make('div',undefined,'hy-search-results');options.id='hySearchResults';options.hidden=true;
 const area=form.closest('.hy-search-panel-inner')||form.parentElement;
 area.append(status,options);
 input.setAttribute('aria-describedby','hySearchStatus');
 input.setAttribute('aria-controls','hySearchResults');
 function find(query){
  if(!consistent)return {kind:'CONFIG_ERROR',matches:[]};
  if(typeof query!=='string'||query.length>80)return {kind:'INVALID',matches:[]};
  const value=normalize(query.trim());
  if(!value)return {kind:'EMPTY',matches:[]};
  const results=active.flatMap(label=>{
   const name=normalize(label);
   let score=value===name?1000:name.includes(value)&&value.length>=2?90+value.length:0;
   const seen=new Set();
   for(const raw of aliases[label]){
    const term=normalize(raw);
    if(seen.has(term))continue;
    seen.add(term);
    if(value===term)score=Math.max(score,650+term.length);
    else if(term.length>=2&&value.includes(term))score=Math.max(score,130+term.length);
    else if(value.length>=2&&term.includes(value))score=Math.max(score,60+value.length);
   }
   return score>0?[{category:label,score}]:[];
  }).sort((a,b)=>b.score-a.score||active.indexOf(a.category)-active.indexOf(b.category));
  if(!results.length)return {kind:'NO_MATCH',matches:[]};
  const [first,second]=results;
  if(results.length===1||first.score>=1000&&second.score<1000)return {kind:'MATCH',category:first.category,matches:[first]};
  return {kind:'AMBIGUOUS',matches:results.slice(0,4)};
 }
 function render(result,query,submitted){
  options.replaceChildren();options.hidden=true;
  switch(result.kind){
   case 'EMPTY':
    status.textContent=submitted?'찾을 수리 내용을 입력해 주세요. 예: 싱크대 누수, 변기 막힘, 전등 교체.':'';
    break;
   case 'NO_MATCH':
    status.textContent='해당 검색어와 일치하는 수리 분야를 찾지 못했습니다. 아래 수리 분야에서 직접 선택해 주세요.';
    break;
   case 'INVALID':
    status.textContent='검색어는 80자 이내로 입력해 주세요.';
    break;
   case 'CONFIG_ERROR':
    status.textContent='수리 분야 정보를 확인할 수 없습니다. 아래 수리 분야에서 직접 선택해 주세요.';
    break;
   case 'MATCH':
    status.textContent='추천 수리 분야: '+result.category+(submitted?' · 회원·비회원 접수 방법을 선택해 주세요.':' · Enter를 누르면 접수 방법을 안내합니다.');
    if(!submitted)showButtons(result.matches);
    break;
   case 'AMBIGUOUS':
    status.textContent='관련 수리 분야가 여러 개입니다. 아래에서 해당하는 분야를 선택해 주세요.';
    showButtons(result.matches);
    break;
  }
 }
 function showButtons(matches){
  for(const item of matches){
   const button=make('button',item.category+' · 접수 방법 보기','hy-search-result');
   button.type='button';button.dataset.cat=item.category;
   options.append(button);
  }
  options.hidden=false;
 }
 const submit=query=>{
  const result=find(query);
  render(result,query,true);
  return result;
 };
 input.addEventListener('input',()=>render(find(input.value),input.value,false));
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'){options.hidden=true;status.textContent='';}
 });
 options.addEventListener('click',event=>{
  const button=event.target.closest('button[data-cat]');
  if(!button||!active.includes(button.dataset.cat))return;
  options.hidden=true;
  status.textContent=button.dataset.cat+' · 회원·비회원 접수 방법을 선택해 주세요.';
 });
 window.JSBServiceSearch=Object.freeze({find,submit,isConfigured:()=>consistent});
 if(!consistent)render({kind:'CONFIG_ERROR'},'',false);
})();