const KEY='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const API='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/';
const W='https://jipsonbom-staging.pages.dev';
const id=/^[a-z][a-z0-9-]{1,23}$/;
const price=x=>Number.isSafeInteger(x)&&x>=1000&&x<=10000000;
const caption=new Intl.NumberFormat('ko-KR');
const won=v=>caption.format(v)+'원';
const q=(d,t,s='')=>Object.assign(d.createElement(t),{textContent:s});
const text=(x,len)=>typeof x==='string'&&x.length>0&&x.length<=len;
let loadPromise=null;
async function get(name){
 const r=await fetch(API+name,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
  headers:{apikey:KEY,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error();return r.json();
}
function validate(o){
 if(!text(o?.version,70)||!text(o?.displayPolicy,250)||!Array.isArray(o.categories)||o.categories.length!==19)throw Error();
 const names=new Set(),ids=new Set(),pins=new Set();
 for(const [i,c] of o.categories.entries()){
  if(c.n!==i+1||!id.test(c.id)||!text(c.name,40)||names.has(c.name)||ids.has(c.id)||!(c.intake===null||text(c.intake,32))||
   !Array.isArray(c.items)||c.items.length<2||c.items.length>8||
   c.items.some(x=>!Array.isArray(x)||!text(x[0],50)||(x[1]!=null&&!price(x[1]))||(x[2]!=null&&!['전문 확인','제조사 A/S 안내'].includes(x[2]))))throw Error();
  if(c.pin!==undefined){if(!Number.isInteger(c.pin)||c.pin<1||c.pin>6||pins.has(c.pin))throw Error();pins.add(c.pin);}
  names.add(c.name);ids.add(c.id);
 }
 if(pins.size!==6)throw Error();return o;
}
export function takeRepairHint(w=window,clean=false){
 const p=new URL(w.location.href);
 if([...p.searchParams].length!==1||!p.searchParams.has('repair')||!id.test(p.searchParams.get('repair'))||p.hash)return null;
 const v=p.searchParams.get('repair');
 if(clean)w.history.replaceState(w.history.state,'',p.pathname);
 return v;
}
async function start(root,{feed=null,guide=null}={}){
 const d=root.ownerDocument,win=d.defaultView,where=root.dataset.jsbRepairCatalog;
 const main=where==='home',owner=where==='member',guest=where==='guest';
 // This is the same public, conditional pilot-price RPC used by guest intake.
 // The public price table is a reference, never a region-wide price promise.
 if(main&&!feed){
  const pilotNotice=d.getElementById('local-pilot-price');
  if(pilotNotice)void get('jsb_first_sink_pilot_price').then(v=>{
   if(!price(v)||!pilotNotice.isConnected)return;
   const notice=d.createTextNode('예상 공임표는 일반 참고 기준입니다. 광명시 일직동 싱크대 수전 교체는 시범 기준 공임 '+won(v)+' (출장 1회 포함, 제품·부품비 별도). 해당 지역·작업 항목의 접수 화면에 시범 기준 공임이 표시될 때 적용되며 방문 예약은 확정되지 않습니다. 시범 작업 A/S 기준은 30일이며 온라인 A/S 기능은 준비 중입니다. ');
   const check=q(d,'a','지역과 작업 항목을 선택하여 실제 적용 기준 확인');check.href=W+'/guest-intake?repair=faucet';check.rel='noopener';
   pilotNotice.replaceChildren(notice,check);
  }).catch(()=>{});
 }
 const pending=q(d,'p','수리 분야와 예상 공임을 불러오는 중입니다.');root.append(pending);
 const inp=(sel,txt)=>{const p=q(d,'p',txt);p.setAttribute('data-repair-price-hint','');(sel.closest('label')??sel).after(p);return p;};
 const link=(u,s)=>Object.assign(q(d,'a',s),{href:u,rel:'noopener'});
 function links(c,item){
  const p=q(d,'p'),query='?repair='+encodeURIComponent(c.id);
  p.className='jsb-catalog-links';
  if(c.intake){
   p.append(link(W+'/guest-intake'+query,'가입 없이 수리 문의'),q(d,'span',' · '),link(W+'/member-auth/login'+query,'로그인·내 문의'));
  }else{
   p.append(q(d,'span','일반 접수에서 수리 내용을 설명해 주세요. 실제 방문 수락은 작업 범위 확인 뒤 진행됩니다. '),
    link(W+'/guest-intake'+query,'가입 없이 수리 문의'),q(d,'span',' · '),link(W+'/member-auth/login'+query,'로그인·내 문의'));
  }
  return p;
 }
 try{
  const [raw,approved]=await Promise.all([feed?feed():(loadPromise??=get('jsb_public_repair_catalog')),guide?guide():get('jsb_public_repair_guide').catch(()=>[])]);
  const cat=validate(raw);
  const rt=(Array.isArray(approved)?approved:[]).filter(x=>text(x.category,40)&&text(x.label,60)&&price(x.labor)&&Number.isSafeInteger(x.visit)&&x.visit>=0&&x.visit<=10000000);
  const match=(c,x)=>rt.find(r=>(r.category===c.name||r.category===c.intake)&&r.label===x[0]);
  const floor=(c,x)=>{const r=match(c,x);return r?'예상 '+won(r.visit+r.labor)+(r.visit? ' (출장 포함)':'')+' · 부품 별도':x[1]?'참고 예상 '+won(x[1])+' · 출장 포함, 부품 별도':x[2]||'별도 견적';};
  const major=(c)=>c.items.find(x=>match(c,x))??c.items.find(x=>price(x[1]))??c.items[0];
  if(!root.isConnected)return;
  pending.textContent=cat.displayPolicy+' ‘별도 견적’ 항목은 수리 내용과 작업 범위를 확인한 뒤 안내합니다.';
  const all=q(d,'div');all.className='jsb-catalog-all';all.id='repair-catalog-all';root.append(all);
  const detailMap=new Map();
  for(const c of cat.categories){
   const det=q(d,'details');det.id='repair-'+c.id;det.className='jsb-catalog-detail';det.append(q(d,'summary',c.n+'. '+c.name));
   const ul=q(d,'ul');
   for(const item of c.items){const s=q(d,'li');s.append(q(d,'strong',item[0]),q(d,'span',' · '+floor(c,item)));ul.append(s);}
   if(c.id==='seal')ul.append(q(d,'li','표시된 욕실 실리콘 금액은 세면대 주변 1구간 기준'));
   if(c.id==='furniture')ul.append(q(d,'li','표시된 커튼봉·블라인드 금액은 창 1곳 기준'));
   det.append(ul);if(main)det.append(links(c));all.append(det);detailMap.set(c.id,det);
  }
  if(main){
   const top=q(d,'div');top.className='jsb-catalog-top';top.setAttribute('aria-label','자주 찾는 수리 6개');
   for(const c of cat.categories.filter(x=>x.pin).sort((a,b)=>a.pin-b.pin)){
    const item=major(c),a=link('#repair-'+c.id,'');a.className='jsb-catalog-card';a.append(q(d,'b',c.name),q(d,'span',item[0]),q(d,'strong',floor(c,item)));
    a.addEventListener('click',()=>{detailMap.get(c.id).open=true;});top.append(a);
   }
   const jump=link('#repair-catalog-all','전체 19개 분야·예상 공임 보기');
   const mainSlot=d.getElementById('repair-featured-near-photos');
   if(mainSlot)mainSlot.append(top,jump);else{root.insertBefore(top,all);root.insertBefore(jump,all);}
   for(const c of cat.categories){
    if(!c.pin)continue;
    for(const card of d.querySelectorAll('button.hy-service-card[data-cat]'))if(card.dataset.cat===c.name){
     const note=card.querySelector('small');if(note)note.textContent=floor(c,major(c));
    }
   }
   root.append(q(d,'p','같은 방문의 출장비는 한 번만 적용됩니다. 고객이 견적과 방문 시간을 승인한 뒤, 견적을 보낸 기사가 최종 수락해야 방문이 확정됩니다.'));
  }
  if(owner||guest){
   const hint=root.dataset.repairHint||takeRepairHint(win),c=cat.categories.find(x=>x.id===hint);
   if(c){detailMap.get(c.id).open=true;root.closest('details').open=true;}
   const hook=()=>{
    const sel=d.querySelector(owner?'#inquiry-category':'#guest-intake-root select[name=category]');
    if(!sel||sel.hasAttribute('data-repair-catalog-hook'))return;
    sel.setAttribute('data-repair-catalog-hook','');
    const p=inp(sel,'');
    const update=()=>{
     const x=cat.categories.find(z=>z.name===sel.value)||cat.categories.find(z=>z.intake===sel.value);
     p.textContent=x?x.name+' · '+major(x)[0]+' '+floor(x,major(x)):'수리 분야를 선택하면 참고 공임을 볼 수 있습니다.';
    };
    sel.addEventListener('change',update);update();
    if(c){
     const form=sel.closest('form'),desc=form?.querySelector(owner?'#inquiry-description':'textarea[name=description]');
     const b=q(d,'button','선택한 분야를 문의에 담기: '+c.name);b.type='button';
     b.onclick=()=>{if(!sel.isConnected)return;const opt=[...sel.options].find(o=>c.intake&&o.value===c.intake);
      if(opt){sel.value=opt.value;sel.dispatchEvent(new win.Event('change',{bubbles:true}));}
      if(desc&&!desc.value)desc.value=c.name+' 문의: ';
      if(!opt)p.textContent='접수 가능한 분야를 선택하고, 문의 내용에 '+c.name+' 작업을 적어 주세요.';
      desc?.focus();
     };
     p.after(b);
    }
    if(owner)sel.addEventListener('focus',update);
   };
   hook();const mo=new win.MutationObserver(hook);mo.observe(d.body,{subtree:true,childList:true});win.addEventListener('pagehide',()=>mo.disconnect(),{once:true});
  }
 }catch{if(root.isConnected)pending.textContent='예상 공임을 불러오지 못했습니다. 확인되지 않은 금액은 표시하지 않습니다.';}
}
export {start as mountRepairCatalog};
if(typeof document!=='undefined'){
 const go=()=>{const node=document.querySelector('[data-jsb-repair-catalog]');if(node)void start(node);};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go,{once:true});else go();
}
