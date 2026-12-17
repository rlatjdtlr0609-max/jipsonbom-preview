const groups=['수전·배관','욕실·변기','전기·조명','문·창호','가구·설치','실리콘·방수','세탁기 연결','배관 점검','생활수리'];
const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const api='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/jsb_public_repair_guide';
const publicKey='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const currency=new Intl.NumberFormat('ko-KR');
const money=n=>currency.format(n)+'원';
const el=(d,t,x='')=>Object.assign(d.createElement(t),{textContent:x});
const member='https://jipsonbom-staging.pages.dev/member-auth/login';
const guest='https://jipsonbom-staging.pages.dev/guest-intake';
const useful=x=>groups.includes(x?.category)&&typeof x.label==='string'&&/^[A-Za-z가-힣0-9 ()/-]{2,60}$/.test(x.label)&&Number.isSafeInteger(x.labor)&&x.labor>0&&x.labor<=999999999999&&Number.isSafeInteger(x.visit)&&x.visit>=0&&x.visit<=999999999999;
const noGuide='등록된 예상 공임이 없습니다. 수리 내용을 남겨 견적을 문의해 주세요.';
export function mountPublicGuide(root,{home=false,load=null}={}){
 if(!root||root.hasAttribute('data-guide-mounted'))return;root.setAttribute('data-guide-mounted','');
 const d=root.ownerDocument,list=el(d,'div'),state=el(d,'p','예상 공임을 불러오는 중입니다.');
 state.setAttribute('role','status');root.append(state,list);
 const links=el(d,'p');const link=(url,s)=>Object.assign(el(d,'a',s),{href:url,rel:'noopener'});
 links.append(el(d,'span','표에 없는 작업은 내용을 남겨 견적을 문의해 주세요. 사진 첨부가 가능한 접수에서는 사진도 함께 올릴 수 있습니다. '));
 if(home){links.append(link(guest,'비회원 수리 문의'),el(d,'span',' · '),link(member,'회원 수리 문의'));}
 root.append(links);
 const render=rows=>{
  if(!root.isConnected||!Array.isArray(rows)||rows.length>300||!rows.every(useful))throw Error();
  state.textContent='표시 금액은 표준 작업 1건의 예상 공임입니다. 부품비는 별도이며, 같은 방문에 출장공임은 한 번만 적용됩니다. 최종 금액은 작업 내용을 확인한 뒤 결정됩니다.';
  for(const g of groups){
   const rr=rows.filter(x=>x.category===g), box=el(d,'details'),vals=rr.map(x=>x.labor+x.visit);
   const low=vals.length?Math.min(...vals):0,high=vals.length?Math.max(...vals):0;
   const caption=rr.length?'예상 '+(low===high?money(low):money(low)+'~'+money(high)):'견적 문의';
   box.append(el(d,'summary',g+' · '+caption));
   if(rr.length){
    const ul=el(d,'ul');
    for(const x of rr)ul.append(el(d,'li',x.label+' '+money(x.labor+x.visit)+' (작업 '+money(x.labor)+' + 출장 '+money(x.visit)+')'));
    box.append(ul);
   }else box.append(el(d,'p',noGuide));
   list.append(box);
   if(home)for(const card of d.querySelectorAll('button.hy-service-card[data-cat]'))if(card.dataset.cat===g){
    const note=card.querySelector('small');if(note)note.textContent=caption;
   }
  }
 };
 const fail=()=>{if(root.isConnected)state.textContent='지금 예상 공임을 불러올 수 없습니다. 확인되지 않은 금액은 표시하지 않습니다.';};
 const source=load??(async()=>{
  const res=await fetch(api,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
   headers:{apikey:publicKey,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(7000)});
  if(!res.ok)throw Error();return res.json();
 });
 void Promise.resolve().then(source).then(render).catch(fail);
}
export function mountPublicGuideAdmin(parent,{alive,call}){
 const d=parent.ownerDocument,w=d.defaultView,root=el(d,'section'),list=el(d,'div'),msg=el(d,'p');
 msg.setAttribute('role','status');
 const run=async()=>{if(!root.isConnected||!alive())return;try{
  const rows=await call('jsb_manage_public_guide',{p_action:'list'});if(!alive()||!root.isConnected)return;
  if(!Array.isArray(rows))throw Error();list.replaceChildren();
  if(!rows.length){msg.textContent='게시 승인된 고객 공임표가 없습니다. 기사 이용료 기준 단가와 별개입니다.';return;}
  msg.textContent='';
  for(const x of rows)if(id.test(x.release)){
   const f=el(d,'form'),heading=el(d,'p',String(x.service).slice(0,64)+' · '+String(x.version).slice(0,120)),label=el(d,'label','홈 화면 수리 분야 '),sel=el(d,'select');
   for(const g of groups)sel.append(Object.assign(el(d,'option',g),{value:g}));
   if(groups.includes(x.category))sel.value=x.category;
   label.append(sel);const l2=el(d,'label','공개 승인 근거 '),ref=Object.assign(el(d,'input'),{minLength:8,maxLength:300,required:true,autocomplete:'off'});
   l2.append(ref);const btn=Object.assign(el(d,'button','이 공임표 공개'),{type:'submit',disabled:x.status!=='PUBLISHED'}),hide=Object.assign(el(d,'button','공임표 숨기기'),{type:'button',disabled:!x.category});
   async function submit(action){if(!alive()||!root.isConnected||ref.value.trim().length<8||!w.confirm(action==='link'?'승인된 이 공임표를 공개할까요?':'공임표 공개를 중지할까요?'))return;
    try{const o=await call('jsb_manage_public_guide',{p_release:x.release,p_category:action==='link'?sel.value:null,p_reference:ref.value.trim(),p_action:action});
     if(o?.updated!==true||o.quoteChanged!==false||o.cashChanged!==false)throw Error();await run();
    }catch{if(alive()&&root.isConnected)msg.textContent='승인된 공임표와 가격 관리 권한, 최신 인증을 확인해 주세요.';}
   }
   f.onsubmit=e=>{e.preventDefault();void submit('link');};hide.onclick=()=>void submit('hide');f.append(heading,label,l2,btn,hide);list.append(f);
  }
 }catch{if(alive()&&root.isConnected)msg.textContent='공임표 목록에 접근할 수 없습니다.';}};
 root.append(el(d,'h3','고객 예상 공임표 공개'),Object.assign(el(d,'button','승인된 고객 공임표 조회'),{type:'button',onclick:()=>void run()}),msg,list);parent.append(root);
 return ()=>root.remove();
}
if(typeof document!=='undefined'){
 const go=()=>{const root=document.querySelector('[data-jsb-public-price-guide]');if(root)mountPublicGuide(root,{home:root.dataset.jsbPublicPriceGuide==='home'});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go,{once:true});else go();
}
