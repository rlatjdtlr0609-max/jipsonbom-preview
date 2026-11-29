/* WORK211/352 · MASTER_11 main-page duplicate-content correction.
 * Original service search, category buttons and intake dialog remain the single entry route.
 * Prior preparation checklist remains accessible by disclosure; no duplicate form or API.
 */
'use strict';
(()=>{
 const home=document.querySelector('[data-screen="home"]');
 const anchor=home?.querySelector('.hy-search-panel');
 const originalCategory=document.querySelector('#intake-category');
 if(!anchor||!originalCategory||document.querySelector('#work211-guide'))return;
 const make=(tag,text,className)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(className)node.className=className;
  return node;
 };
 const block=make('details',undefined,'wrap work211-guide');
 block.id='work211-guide';
 const summary=make('summary','수리 접수 전 준비사항 보기');
 block.append(summary);
 const contents=make('div',undefined,'work211-guide-body');
 contents.append(make('p','사진·증상·방문시간을 미리 준비하면 접수에 도움이 됩니다.','work211-intro'));
 const prep=make('div',undefined,'work211-prep');
 prep.setAttribute('aria-label','접수 전 준비사항');
 for(const message of ['고장 부위가 보이도록 사진 준비','발생한 증상과 위치 설명','방문 가능한 시간대 미리 확인']){
  prep.append(make('span','✓ '+message));
 }
 contents.append(prep);
 const action=make('button','접수 방법 보기','work211-action');
 action.type='button';
 const note=make('p','기존 수리 분야 선택 및 회원·비회원 접수 안내를 엽니다. 이 페이지에서 개인정보·사진을 저장하거나 전송하지 않습니다.','work211-note');
 note.setAttribute('role','note');
 contents.append(action,note);
 block.append(contents);
 action.addEventListener('click',()=>{
  const open=home.querySelector('.hy-hero-actions [data-intake-open]');
  if(open)open.click();
  else{
   action.disabled=true;
   note.textContent='접수 경로가 연결되지 않아 진행을 차단했습니다.';
  }
 });
 anchor.insertAdjacentElement('afterend',block);
})();