const KEY='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const API='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/';
const W='https://jipsonbom-staging.pages.dev';
const id=/^[a-z][a-z0-9-]{1,23}$/;
const price=x=>Number.isSafeInteger(x)&&x>=1000&&x<=10000000;
const caption=new Intl.NumberFormat('ko-KR');
const won=v=>caption.format(v)+'원';
const q=(d,t,s='')=>Object.assign(d.createElement(t),{textContent:s});
const text=(x,len)=>typeof x==='string'&&x.length>0&&x.length<=len;
const researchTypes=new Set(['공임','예시','전문비용','점검','제조사비용','산정기준']);
const researchRef=x=>{const r=x?.[3];return r&&researchTypes.has(r.kind)&&typeof r.scope==='string'&&r.scope.length>0&&r.scope.length<=160&&((r.kind==='산정기준'&&r.amount===null)||price(r.amount))?r:null;};
const researchLabel=r=>({공임:'시장 참고 공임',예시:'시장 비용 예시',전문비용:'전문업체 비용 예시',점검:'기본 점검비 예산',제조사비용:'제조사 출장비 참고',산정기준:'산정 기준'}[r.kind]);
const researchText=x=>{const r=researchRef(x);if(!r)return null;if(price(x[1])&&(r.kind!=='공임'||x[1]!==r.amount))return null;if(r.kind==='공임'&&!price(x[1]))return null;return researchLabel(r)+(r.amount===null?'': ' '+won(r.amount))+' · '+r.scope+(r.kind==='공임'?' (출장 1회 포함, 부품 별도)':'')+(x[2]?' · '+x[2]:'')+' · 확정 견적 아님';};

let loadPromise=null;
async function get(name){
 const controller=typeof AbortSignal.timeout==='function'?null:new AbortController();
 const timer=controller?setTimeout(()=>controller.abort(),7000):null;
 try{
  const r=await fetch(API+name,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
   headers:{apikey:KEY,'Content-Type':'application/json'},body:'{}',signal:controller?controller.signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Error();return await r.json();
 }finally{if(timer!==null)clearTimeout(timer);}
}
function validate(o){
 if(!text(o?.version,70)||!text(o?.displayPolicy,250)||!Array.isArray(o.categories)||o.categories.length!==19)throw Error();
 const names=new Set(),ids=new Set(),pins=new Set();
 for(const [i,c] of o.categories.entries()){
  if(c.n!==i+1||!id.test(c.id)||!text(c.name,40)||names.has(c.name)||ids.has(c.id)||!(c.intake===null||text(c.intake,32))||
   !Array.isArray(c.items)||c.items.length<2||c.items.length>12||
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
 let pilotPricePromise=Promise.resolve(null);
 if(main&&!feed){
  const pilotNotice=d.getElementById('local-pilot-price');
  if(pilotNotice)pilotPricePromise=get('jsb_first_sink_pilot_price').then(v=>{
   if(!price(v)||!pilotNotice.isConnected)return null;
   const notice=d.createTextNode('광명시 일직동 싱크대 수전 교체의 공개 시범 기준 공임: '+won(v)+' (출장 1회 포함, 제품·부품비 별도). 아래 일반 참고 공임과 구분됩니다. 해당 지역·작업의 접수 화면에서 시범 공임 적용 조건을 확인하세요. 방문 예약은 보장되지 않습니다. 시범 작업 A/S 기준은 30일입니다. ');
   const check=q(d,'a','광명 일직동 시범 공임 적용 기준 확인');check.href=W+'/guest-intake?repair=faucet#region=4121065500';check.rel='noopener';
   pilotNotice.replaceChildren(notice,check);return v;
  }).catch(()=>null);
 }
 const pending=q(d,'p','수리 분야와 예상 공임을 불러오는 중입니다.');root.append(pending);
 const inp=(sel,txt)=>{const p=q(d,'p',txt);p.setAttribute('data-repair-price-hint','');(sel.closest('label')??sel).after(p);return p;};
 const link=(u,s)=>Object.assign(q(d,'a',s),{href:u,rel:'noopener'});
 function links(c,item){
  const p=q(d,'p'),query='?repair='+encodeURIComponent(c.id);
  p.className='jsb-catalog-links';
  if(c.intake){
   p.append(link(W+'/guest-intake'+query,'가입 없이 수리 문의'),q(d,'span',' · '),link(W+'/member-auth/login?intent=inquiry&repair='+encodeURIComponent(c.id),'회원 수리 문의'));
  }else{
   p.append(q(d,'span','일반 접수에서 수리 내용을 설명해 주세요. 실제 방문 수락은 작업 범위 확인 뒤 진행됩니다. '),
    link(W+'/guest-intake'+query,'가입 없이 수리 문의'),q(d,'span',' · '),link(W+'/member-auth/login?intent=inquiry&repair='+encodeURIComponent(c.id),'회원 수리 문의'));
  }
  return p;
 }
 try{
  const [raw,approved]=await Promise.all([feed?feed():(loadPromise??=get('jsb_public_repair_catalog')),guide?guide():get('jsb_public_repair_guide').catch(()=>[])]);
  const cat=validate(raw);
  const rt=(Array.isArray(approved)?approved:[]).filter(x=>text(x.category,40)&&text(x.label,60)&&price(x.labor)&&Number.isSafeInteger(x.visit)&&x.visit>=0&&x.visit<=10000000);
  const match=(c,x)=>rt.find(r=>(r.category===c.name||r.category===c.intake)&&r.label===x[0]);
  const floor=(c,x)=>{const r=match(c,x);return r?'일반 예상 '+won(r.visit+r.labor)+(r.visit? ' (출장 포함)':'')+' · 부품 별도':(researchText(x)??(x[1]?'일반 참고 예상 '+won(x[1])+' · 출장 포함, 부품 별도':x[2]||'별도 견적'));};
  const major=(c)=>c.items.find(x=>match(c,x))??c.items.find(x=>price(x[1]))??c.items[0];
  if(!root.isConnected)return;
  pending.textContent=cat.displayPolicy+' ‘별도 견적’ 항목은 수리 내용과 작업 범위를 확인한 뒤 안내합니다.';
  const all=q(d,'div');all.className='jsb-catalog-all';all.id='repair-catalog-all';root.append(all);
  const detailMap=new Map();
  for(const c of cat.categories){
   const det=q(d,'details');det.id='repair-'+c.id;det.className='jsb-catalog-detail';det.append(q(d,'summary',c.n+'. '+c.name));
   const ul=q(d,'ul');
   for(const item of c.items){const s=q(d,'li');s.append(q(d,'strong',item[0]),q(d,'span',' · '+floor(c,item)));ul.append(s);}
   if(main&&c.id==='faucet')void pilotPricePromise.then(v=>{
    if(!price(v)||!ul.isConnected)return;
    const sink=[...ul.children].find(li=>li.querySelector('strong')?.textContent==='싱크대 수전 교체');
    if(!sink)return;
    const pilotLine=q(d,'span');pilotLine.className='w942-pilot-price work888-exact-price';pilotLine.dataset.pilotPrice=String(v);
    const a=link(W+'/guest-intake?repair=faucet#region=4121065500','광명시 일직동 시범 기준 '+won(v)+' · 적용조건 확인');
    pilotLine.append(a,q(d,'span',' (출장 1회 포함, 부품 별도 · 해당 지역만 · 방문 예약 보장 아님)'));
    sink.append(pilotLine);
   });
   if(c.id==='seal')ul.append(q(d,'li','표시된 욕실 실리콘 금액은 세면대 주변 1구간 기준'));
   if(c.id==='furniture')ul.append(q(d,'li','표시된 커튼봉·블라인드 금액은 창 1곳 기준'));
   det.append(ul);if(main)det.append(links(c));all.append(det);detailMap.set(c.id,det);
  }
  if(main){
   // WORK856: home-only compact cards. Keep every original details ID,
   // policy text and links; prices are derived from the same validated feed.
   const icons=['💧','🚽','💡','🚪','🛠','🫧','🧺','🌊','🍳','🔐','🪟','🧱','▧','🌿','♨','❄','🔌','🏡','🧰'];
   const controls=q(d,'div');controls.className='jsb856-controls';
   const title=d.getElementById('jsb856-catalog-title');
   const search=q(d,'input');search.type='search';search.placeholder='수리 분야 또는 작업 검색';search.maxLength=80;
   search.setAttribute('aria-label','전체 공임표 분야 또는 작업 검색');
   const count=q(d,'p','19개 수리 분야');count.className='jsb856-results';count.setAttribute('role','status');
   const hint=q(d,'p','카드는 대표 작업의 일반 참고 공임입니다. 지역별 시범 기준은 별도이며 부품비 별도, 확정 견적은 아닙니다. 가격 미등록 작업은 별도 견적합니다. ');hint.className='jsb856-hint';
   hint.append(link('#local-pilot-price','지역별 시범 공임 안내'));
   controls.append(search,count,hint);all.before(controls);
   if(title)all.setAttribute('aria-labelledby',title.id);else all.setAttribute('aria-label','전체 19개 수리 분야 · 예상 공임');
   const cards=new Map(),empty=q(d,'p','일치하는 수리 분야가 없습니다. 다른 검색어를 입력해 주세요.');
   empty.className='jsb856-empty';empty.hidden=true;
   // WORK863: one catalog, desktop all; mobile shows the six pinned cards by default.
   const mobile=win.matchMedia('(max-width:759px)');let expanded=false;
   const toggle=q(d,'button','전체 19개 수리 분야 보기');toggle.type='button';
   toggle.className='jsb863-toggle';toggle.setAttribute('aria-controls',all.id);toggle.setAttribute('aria-expanded','false');
   all.after(toggle);
   const clean=x=>String(x??'').normalize('NFKC').toLocaleLowerCase('ko-KR').trim();
   const filter=()=>{
    const term=clean(search.value),words=term.split(/[\s,·/]+/u).filter(Boolean);
    let n=0;
    for(const c of cat.categories){
     const card=cards.get(c.id),det=detailMap.get(c.id);
     const queryFields=[c.name,c.intake??'',...c.items.map(a=>a[0])].map(clean);
     const matchSearch=words.every(w=>queryFields.some(f=>f.includes(w)));
     const show=matchSearch&&(!mobile.matches||expanded||words.length>0||!!c.pin);
     card.hidden=!show;if(!show&&det.open)det.open=false;
     if(show){
      n++;card.style.setProperty('--jsb856-order',String(n*10));
      det.style.setProperty('--jsb856-order-pc',String(Math.ceil(n/4)*40+1));
      det.style.setProperty('--jsb856-order-mobile',String(Math.ceil(n/2)*20+1));
     }
    }
    count.textContent=words.length?'검색 결과 '+n+'개 분야':mobile.matches&&!expanded?'주요 6개 분야 · 전체 19개':'19개 수리 분야';
    empty.hidden=n!==0;toggle.hidden=!mobile.matches||words.length>0;
    toggle.textContent=expanded?'주요 6개 분야만 보기':'전체 19개 수리 분야 보기';
    toggle.setAttribute('aria-expanded',String(expanded));

   };
   for(const c of cat.categories){
    const det=detailMap.get(c.id),item=major(c),approvedItem=match(c,item);
    const ref=researchRef(item);const amount=approvedItem?approvedItem.visit+approvedItem.labor:price(item[1])?item[1]:ref?.amount??null;
    const card=q(d,'button');card.type='button';card.className='jsb856-card';
    card.setAttribute('aria-controls',det.id);card.setAttribute('aria-expanded','false');
    const topRow=q(d,'span');topRow.className='jsb856-cardtop';
    const icon=q(d,'span',icons[c.n-1]);icon.className='jsb856-icon jsb856-icon-'+((c.n-1)%6);icon.setAttribute('aria-hidden','true');
    const number=q(d,'span',String(c.n).padStart(2,'0'));number.className='jsb856-number';topRow.append(icon,number);
    const heading=q(d,'strong',c.name);heading.className='jsb856-card-title';
    const info=q(d,'span',item[0]);info.className='jsb856-item';
    const money=q(d,'span',amount!==null?(ref&&!price(item[1])&&!approvedItem?researchLabel(ref)+' ':'참고 ')+won(amount):'별도 견적');money.className='jsb856-amount'+(amount===null?' jsb856-quote':'');
    const arrow=q(d,'span','›');arrow.className='jsb856-arrow';arrow.setAttribute('aria-hidden','true');money.append(arrow);
    card.append(topRow,heading,info,money);cards.set(c.id,card);all.append(card);
    if(c.id==='faucet')void pilotPricePromise.then(v=>{
      if(!price(v)||!card.isConnected)return;
      const sink=c.items.find(x=>x[0]==='싱크대 수전 교체');if(!sink)return;
      const ordinary=match(c,sink);const reference=ordinary?ordinary.visit+ordinary.labor:price(sink[1])?sink[1]:null;
      const note=q(d,'span','싱크대 수전: 광명 일직동 시범 '+won(v)+(reference?' · 일반 참고 '+won(reference):''));
      note.className='w942-pilot-price';card.append(note);
    });
    card.addEventListener('click',()=>{
     const was=det.open;
     for(const other of detailMap.values())if(other!==det)other.open=false;
     det.open=!was;
     if(det.open){card.setAttribute('aria-expanded','true');win.requestAnimationFrame(()=>{det.scrollIntoView({block:'start',behavior:'auto'});det.querySelector('summary')?.focus({preventScroll:true});});}
     else{card.setAttribute('aria-expanded','false');card.focus();}
    });
    det.querySelector('summary').addEventListener('click',()=>{if(det.open)win.requestAnimationFrame(()=>card.focus({preventScroll:true}));});
    det.addEventListener('toggle',()=>{
     if(det.open&&card.hidden){search.value='';expanded=true;filter();}
     card.setAttribute('aria-expanded',String(det.open));
    });
   }
   all.append(empty);all.classList.add('jsb856-grid');search.addEventListener('input',filter);
   toggle.addEventListener('click',()=>{expanded=!expanded;filter();});
   mobile.addEventListener('change',()=>{if(mobile.matches&&cat.categories.some(c=>!c.pin&&detailMap.get(c.id).open))expanded=true;filter();});
   filter();
   const openAnchor=()=>{
    const hash=win.location.hash;
    if(hash==='#repair-catalog-all'){search.value='';expanded=true;filter();title?.scrollIntoView({block:'start'});return;}
    if(!/^#repair-[a-z][a-z0-9-]{1,23}$/.test(hash))return;
    const det=detailMap.get(hash.slice(8)),card=cards.get(hash.slice(8));if(!det)return;
    if(card?.hidden){search.value='';expanded=true;filter();}
    det.open=true;win.requestAnimationFrame(()=>det.scrollIntoView({block:'start'}));
   };
   // Direct bookmarked links may arrive before async catalog rendering completes.
   if(win.location.hash.startsWith('#repair-'))win.requestAnimationFrame(openAnchor);
   win.addEventListener('hashchange',openAnchor);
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

