const base='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/';
const allowed=Object.freeze({
 main:['','집손봄'],
 customer:['customer-guide.html','집손봄 고객 이용안내'],
 guest:['guest-repair.html','집손봄 비회원 수리접수 안내'],
 technician:['technician-apply.html','집손봄 개인 수리기사 가입 안내'],
 company:['company-guide.html','집손봄 수리업체 등록 안내'],
 address:['address-search.html','집손봄 주소 찾기'],
 status:['service-status.html','집손봄 서비스 운영 현황']
});
export function mountPublicShare(root=document,win=window){
 for(const group of root.querySelectorAll('[data-jsb-share]')){
  if(group.dataset.jsbShareMounted==='1')continue;
  const kind=group.dataset.jsbShare;if(!Object.prototype.hasOwnProperty.call(allowed,kind))continue;
  const btn=group.querySelector('button'),feedback=group.querySelector('[role=status]'),manual=group.querySelector('input');
  if(!btn||!feedback||!manual)continue;
  group.dataset.jsbShareMounted='1';
  const page=allowed[kind];
  const technicianGuide=kind==='technician'&&win.location?.pathname==='/jipsonbom-preview/technician-guide.html';
  const title=technicianGuide?'집손봄 수리기사 이용안내':page[1];
  const url=base+(technicianGuide?'technician-guide.html':page[0]);
  // One share control on each public page; always canonical URL, never form input, query or fragment.
  let pending=false;
  const reset=()=>{manual.hidden=true;manual.value='';feedback.textContent='';};
  btn.hidden=false;btn.textContent='공유하기';
  btn.addEventListener('click',async()=>{
   if(pending)return;pending=true;reset();
   try{
    const data={title,url};let native=typeof win.navigator.share==='function';
    if(native&&typeof win.navigator.canShare==='function'){try{native=win.navigator.canShare(data);}catch{native=false;}}
    if(native){
     try{await win.navigator.share(data);feedback.textContent='공유 창을 닫았습니다.';return;}
     catch(e){if(e?.name==='AbortError'){feedback.textContent='공유를 취소했습니다. 필요하면 공유하기를 다시 눌러 주세요.';return;}}
    }
    // Manual fallback remains immediately usable if clipboard permission or API is unavailable.
    manual.value=url;manual.hidden=false;feedback.textContent='아래 공개 링크를 복사해 주세요.';
    try{await win.navigator.clipboard.writeText(url);manual.hidden=true;manual.value='';feedback.textContent='이 페이지 링크를 복사했습니다.';}
    catch{manual.focus();manual.select();feedback.textContent='자동 복사를 사용할 수 없어 공개 링크를 선택했습니다. 복사해 주세요.';}
   }finally{pending=false;}
  });
  win.addEventListener('pagehide',reset);
 }
}
if(typeof document!=='undefined')mountPublicShare();
