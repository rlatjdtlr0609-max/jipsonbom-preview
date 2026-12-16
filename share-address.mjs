const base='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/';
const allowed=Object.freeze({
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
  const [page,title]=allowed[kind],url=new URL(page,base).href;
  const doc=group.ownerDocument;
  const kakao=doc.createElement('button');kakao.type='button';
  kakao.className=btn.className;kakao.dataset.jsbKakao='true';kakao.textContent='카카오톡 공유';
  const copyButton=doc.createElement('button');copyButton.type='button';
  copyButton.className=btn.className;copyButton.textContent='링크 복사';
  copyButton.hidden=true;btn.after(kakao,copyButton);
  let busy=false,copyForKakao=false;
  function reset(){
   manual.hidden=true;manual.value='';copyButton.hidden=true;feedback.textContent='';copyForKakao=false;
  }
  async function copy(forKakao){
   try{
    await win.navigator.clipboard.writeText(url);
    feedback.textContent=forKakao?'공개 링크를 복사했습니다. 카카오톡 채팅방에 붙여넣어 보내세요.':'공개 안내 링크를 복사했습니다.';
    return;
   }catch{}
   manual.value=url;manual.hidden=false;manual.focus();manual.select();
   feedback.textContent=forKakao?'공개 링크를 선택했습니다. 복사한 뒤 카카오톡 채팅방에 붙여넣으세요.':'자동 복사를 사용할 수 없어 링크를 선택했습니다. 복사해 주세요.';
  }
  async function choose(forKakao){
   if(busy)return;busy=true;reset();copyForKakao=forKakao;
   try{
    const data={title,url};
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
      feedback.textContent=forKakao?'카카오톡을 선택한 경우, 카카오톡에서 받을 사람을 정해 전송하세요.':'공유 창을 닫았습니다.';
      return;
     }catch(e){if(e?.name==='AbortError')return;}
    }
    await copy(forKakao);
   }finally{busy=false;}
  }
  btn.addEventListener('click',()=>void choose(false));
  kakao.addEventListener('click',()=>void choose(true));
  copyButton.addEventListener('click',async()=>{
   if(busy)return;busy=true;
   try{await copy(copyForKakao);}finally{busy=false;}
  });
  win.addEventListener('pagehide',reset);
  btn.hidden=false;
 }
}
if(typeof document!=='undefined')mountPublicShare();
