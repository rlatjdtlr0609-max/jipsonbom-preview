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
  const kind=group.dataset.jsbShare;if(!Object.hasOwn(allowed,kind))continue;
  const btn=group.querySelector('button'),feedback=group.querySelector('[role=status]'),manual=group.querySelector('input');
  if(!btn||!feedback||!manual)continue;
  group.dataset.jsbShareMounted='1';
  const page=allowed[kind];
  const technicianGuide=kind==='technician'&&win.location?.pathname==='/jipsonbom-preview/technician-guide.html';
  const title=technicianGuide?'집손봄 수리기사 이용안내':page[1];
  const url=base+(technicianGuide?'technician-guide.html':page[0]);
  if(kind==='guest'||kind==='status'){
   // One share button: share the public information page only (no form or personal data).
   let pending=false;const reset=()=>{manual.hidden=true;manual.value='';feedback.textContent='';};
   btn.hidden=false;btn.textContent='공유하기';
   btn.addEventListener('click',async()=>{
    if(pending)return;pending=true;reset();
    try{
     const data={title,url};let native=typeof win.navigator.share==='function';
     if(native&&typeof win.navigator.canShare==='function'){try{native=win.navigator.canShare(data);}catch{native=false;}}
     if(native){try{await win.navigator.share(data);feedback.textContent='공유 창을 닫았습니다.';return;}
      catch(e){if(e?.name==='AbortError'){feedback.textContent='공유를 취소했습니다. 필요하면 공유하기를 다시 눌러 주세요.';return;}}}
     manual.value=url;manual.hidden=false;feedback.textContent='아래 공개 링크를 복사해 주세요.';
     try{await win.navigator.clipboard.writeText(url);manual.hidden=true;manual.value='';feedback.textContent=kind==='status'?'서비스 운영 현황 링크를 복사했습니다.':'수리 문의 안내 링크를 복사했습니다.';}
     catch{manual.focus();manual.select();feedback.textContent='자동 복사를 사용할 수 없어 공개 링크를 선택했습니다. 복사해 주세요.';}
    }finally{pending=false;}
   });
   win.addEventListener('pagehide',reset);continue;
  }
  const doc=group.ownerDocument;
  const kakao=doc.createElement('button');kakao.type='button';
  kakao.className=btn.className;kakao.dataset.jsbKakao='true';kakao.textContent='카카오톡용 링크 복사';
  const copyButton=doc.createElement('button');copyButton.type='button';
  copyButton.className=btn.className;copyButton.textContent='링크 복사';
  btn.after(kakao,copyButton);
  let busy=false,copyForKakao=false;
  function reset(){
   manual.hidden=true;manual.value='';feedback.textContent='';copyForKakao=false;
  }
  async function copy(forKakao){
   // Keep the manual option visible even if permission prompts or the clipboard API stalls.
   manual.value=url;manual.hidden=false;
   feedback.textContent=forKakao?'아래 링크를 복사해 카카오톡 채팅방에 붙여넣어 주세요.':'아래 공개 링크를 복사해 주세요.';
   try{
    await win.navigator.clipboard.writeText(url);
    manual.hidden=true;manual.value='';
    feedback.textContent=forKakao?'이 페이지 링크를 복사했습니다. 카카오톡 채팅방에 붙여넣어 보내세요.':'이 페이지 링크를 복사했습니다.';
    return;
   }catch{}
   manual.value=url;manual.hidden=false;manual.focus();manual.select();
   feedback.textContent=forKakao?'공개 링크를 선택했습니다. 복사한 뒤 카카오톡 채팅방에 붙여넣으세요.':'자동 복사를 사용할 수 없어 링크를 선택했습니다. 복사해 주세요.';
  }
  async function choose(forKakao){
   if(busy)return;busy=true;reset();copyForKakao=forKakao;
   try{
    const data={title,url};
    feedback.textContent=forKakao?'카카오톡을 선택할 수 있는 공유 창을 확인합니다.':'공유 방법을 확인합니다.';
    let native=typeof win.navigator.share==='function';
    if(native&&typeof win.navigator.canShare==='function'){
     try{native=win.navigator.canShare(data);}catch{native=false;}
    }
    if(native){
     if(forKakao){
      feedback.textContent='공유 목록에서 카카오톡을 선택하세요. 목록에 없으면 링크를 복사해 붙여넣을 수 있습니다.';
      copyButton.hidden=false;
     }
     try{
      await win.navigator.share(data);
      feedback.textContent=forKakao?'공유 창을 닫았습니다. 카카오톡이 목록에 없으면 링크 복사를 이용하세요.':'공유 창을 닫았습니다.';
      return;
     }catch(e){if(e?.name==='AbortError'){feedback.textContent='공유를 취소했습니다. 필요하면 링크 복사를 이용하세요.';return;}}
    }
    await copy(forKakao);
   }finally{busy=false;}
  }
  btn.addEventListener('click',()=>void choose(false));
  kakao.addEventListener('click',async()=>{
   if(busy)return;busy=true;reset();copyForKakao=true;
   try{await copy(true);}finally{busy=false;}
  });
  copyButton.addEventListener('click',async()=>{
   if(busy)return;busy=true;
   try{await copy(copyForKakao);}finally{busy=false;}
  });
  win.addEventListener('pagehide',reset);
  if(kind!=='main')btn.hidden=false;
 }
}
if(typeof document!=='undefined')mountPublicShare();

