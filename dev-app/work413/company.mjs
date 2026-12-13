const U=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const D=['BUSINESS','CONTRACT','INSURANCE','OTHER'];
const R='jsb_w10_provider_read',W='jsb_w10_provider_command';
const a=x=>Array.isArray(x)?x.slice(0,100):[];
const s=(x,n=100)=>typeof x==='string'?x.slice(0,n):'';
export function mountCompany({root,rpc,getAccount,confirm=q=>window.confirm(q),makeKey=()=>crypto.randomUUID()}){
 const doc=root.ownerDocument;let turn=0,busy=false,pending=null,actor=null;
 const add=(p,t,v)=>{const e=doc.createElement(t);if(v!==undefined)e.textContent=v;p.append(e);return e;};
 const btn=(p,t,f)=>{const e=add(p,'button',t);e.type='button';e.addEventListener('click',f);return e;};
 return (function init(){const reset=()=>{const stamp=++turn,id=getAccount();if(actor!==id)pending=null;actor=id;busy=false;root.replaceChildren();
  add(root,'h2','수리업체·소속기사·작업 일정 (DEV)');add(root,'p','승인된 시험계정과 합성자료만 사용하세요. 실제 서류 업로드·수동 배정·실정산은 제공하지 않습니다.');
  const status=add(root,'p',U.test(id||'')?'본인 업체·소속을 조회하세요.':'로그인 후 이용하세요.');status.setAttribute('role','status');if(!U.test(id||''))return;
  const current=()=>stamp===turn&&getAccount()===id;
  btn(root,'내 업체·소속 조회',()=>run(load));
  const retry=btn(root,'미확정 요청 다시 확인',()=>{if(pending)return cmd(...pending.args);});retry.hidden=!pending;
  const body=add(root,'div');
  async function run(work){if(busy||!current())return;busy=true;try{await work();}catch{if(current())status.textContent='권한 또는 개발 서버 연결을 확인하세요.';}finally{if(current()){busy=false;retry.hidden=!pending;}}}
  const rd=target=>rpc(R,{p_domain:'repair',p_view:'self',p_target:target});
  function cmd(action,target,data,org){const sig=JSON.stringify([action,target,data]);if(!current()||busy)return;if(pending&&pending.sig!==sig){status.textContent='이전 요청을 동일한 내용으로 먼저 확인하세요.';return;}if(!confirm('승인된 시험 계정의 DEV 기록을 변경할까요?'))return;
   const key=pending?.key||makeKey();if(!U.test(key))return;pending={sig,key,args:[action,target,data,org]};return run(async()=>{const x=await rpc(W,{p_domain:'repair',p_action:action,p_target:target,p_data:data,p_key:key});if(!current())return;if(!U.test(x?.org_id||'')||(org&&x.org_id!==org))throw Error('unverified');pending=null;await load();});}
  function form(title,defs,fn){const f=add(body,'form'), controls={};for(const [name,label,max,choices] of defs){const l=add(f,'label',label+' '),x=add(l,choices?'select':'input');if(choices)for(const c of choices){const o=add(x,'option',c);o.value=c;}else{x.maxLength=max;x.autocomplete='off';}x.required=true;controls[name]=x;}
   const b=add(f,'button',title);b.type='submit';f.addEventListener('submit',e=>{e.preventDefault();if(!f.reportValidity())return;const out=Object.fromEntries(Object.entries(controls).map(([k,x])=>[k,x.value.trim()]));if(Object.values(out).every(Boolean))return fn(out);});}
  async function load(){const top=await rd(null);if(!current())return;if(!top||!Array.isArray(top.memberships))throw Error('shape');let org=null;if(top.organization!==null){const oid=top.organization?.id;if(!U.test(oid||''))throw Error('id');org=await rd(oid);if(!current())return;if(!org||org.id!==oid||org.owner!==true){body.replaceChildren();throw Error('owner');}}
   body.replaceChildren();add(body,'h3','내 수리업체');
   if(!org)form('합성 업체 등록·심사 신청',[['name','업체명',100],['representative','합성 대표자',100],['business_number','합성 사업자번호',10]],d=>{if(/^\d{10}$/.test(d.business_number))return cmd('profile',null,d,null);});
   else {const id=org.id;add(body,'p',s(org.name)+' · '+s(org.application,20)+' · '+(org.active===true?'승인 완료':'서류 검증·승인 대기'));
    for(const z of a(org.documents))if(D.includes(z.kind))add(body,'p',z.kind+' · '+s(z.state,20));
    form('합성 서류 참조 제출',[['kind','서류 종류',0,D],['reference','기존 승인된 합성 참조만',200]],d=>{if(D.includes(d.kind))return cmd('submit_document',id,d,id);});
    if(org.active===true){add(body,'h3','소속 기사');form('승인 기사 초대',[['worker_id','기사 UUID',36]],d=>{if(U.test(d.worker_id))return cmd('invite',id,d,id);});
     for(const m of a(org.roster))if(U.test(m?.id||'')&&U.test(m?.worker_id||'')){const p=add(body,'p',m.worker_id+' · '+s(m.state,20));if(m.state==='INVITED')btn(p,'초대 회수',()=>cmd('withdraw_invite',m.id,{},id));if(m.state==='ACCEPTED')btn(p,'소속 종료',()=>cmd('end_membership',m.id,{},id));}
     const catalog=await rpc('jsb_w05_management_read',{p_resource:'regions',p_target:null});if(!current())return;
     const codes=a(catalog).map(x=>x?.code).filter(x=>typeof x==='string'&&/^[A-Z0-9_-]{1,30}$/.test(x));
     if(codes.length)form('검증 지역 추가',[['region','승인 지역',0,[...new Set(codes)]]],d=>{if(codes.includes(d.region))return cmd('region_add',id,d,id);});
     for(const item of a(org.regions)){const region=typeof item==='string'?item:item?.region??item?.code;if(typeof region==='string'&&/^[A-Z0-9_-]{1,30}$/.test(region)){const p=add(body,'p','등록 지역 '+region);btn(p,'지역 제외',()=>cmd('region_remove',id,{region},id));}}}
    add(body,'h3','업체 연계 작업·방문');add(body,'p','예약 확정 당시 소속 스냅샷만 조회합니다. 수동 배정 또는 재배정은 아직 제공하지 않습니다.');
    for(const j of a(org.work))if(U.test(j?.id||''))add(body,'p',s(j.service_code,50)+' · '+s(j.slot_start,35)+' · '+s(j.visit_status,25));}
   add(body,'h3','내 업체 소속 요청');for(const m of a(top.memberships))if(U.test(m?.id||'')&&U.test(m?.org_id||'')){const p=add(body,'p',s(m.name)+' · '+s(m.state,20));if(m.state==='INVITED')for(const [label,decision] of [['초대 수락','ACCEPTED'],['초대 거절','DECLINED']])btn(p,label,()=>cmd('respond_invite',m.id,{decision},m.org_id));if(m.state==='ACCEPTED')btn(p,'내 소속 종료',()=>cmd('end_membership',m.id,{},m.org_id));}
   status.textContent='본인 업체·소속 정보를 확인했습니다.';
  }
 };reset();return reset;})();
}
