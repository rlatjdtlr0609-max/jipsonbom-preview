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
  let busy=false;
  async function copy(){
   try{await win.navigator.clipboard.writeText(url);feedback.textContent='공개 안내 링크를 복사했습니다.';return;}
   catch{}
   manual.value=url;manual.hidden=false;manual.focus();manual.select();
   feedback.textContent='자동 복사를 사용할 수 없어 링크를 선택했습니다. 복사해 주세요.';
  }
  btn.addEventListener('click',async()=>{
   if(busy)return;busy=true;feedback.textContent='';manual.hidden=true;manual.value='';
   try{
    if(typeof win.navigator.share==='function'){
     try{await win.navigator.share({title,url});feedback.textContent='공유 창을 닫았습니다.';return;}
     catch(e){if(e?.name==='AbortError')return;}
    }
    await copy();
   }finally{busy=false;}
  });
  win.addEventListener('pagehide',()=>{manual.hidden=true;manual.value='';feedback.textContent='';});
  btn.hidden=false;
 }
}
if(typeof document!=='undefined')mountPublicShare();
