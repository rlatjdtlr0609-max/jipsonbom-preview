const ID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ROLES=new Set(['customer','worker']);
const CASE_STATES=Object.freeze({OPEN:'접수',IN_REVIEW:'검토 중',FOLLOW_UP_REQUIRED:'재방문 검토',RESOLVED:'처리 완료'});
const WORKER_STATES=Object.freeze({AWAITING_WORKER:'기사 검토 대기',WORKER_REVIEWING:'기사 검토 중',WORKER_RESPONSE_RECORDED:'기사 처리 결과 기록'});
const ELIGIBILITY=Object.freeze({PENDING_POLICY_REVIEW:'적용 정책 검토 필요',WITHIN_APPROVED_WINDOW:'승인 기간 내 접수',OUTSIDE_APPROVED_WINDOW:'승인 기간 밖 접수'});
const WORK_STATES=Object.freeze({READY:'방문 대기',WORK_STARTED:'수리 작업 중',WORKER_DONE:'기사 수리 완료',CUSTOMER_CONFIRMED:'고객 완료 확인',OPERATOR_CONFIRMED:'운영 완료 판정',ISSUE_RAISED:'수리 문제 검토 중',CANCELLED:'방문 취소',SAFETY_STOPPED:'안전상 중지'});
const ERRORS=Object.freeze({LOGIN_REQUIRED:'로그인 후 이용하세요.',ACCOUNT_CHANGED:'계정이나 선택 화면이 변경됐습니다. 다시 조회해 주세요.',ACCESS_DENIED:'선택한 예약이나 A/S 사례에 접근할 권한이 없습니다.',AUTH_REQUIRED:'로그인 세션을 다시 확인해 주세요.',STALE_VERSION:'예약이 변경됐습니다. 예약 상세를 다시 조회해 주세요.',IDEMPOTENCY_CONFLICT:'다른 요청으로 처리됐습니다. 예약 상세를 다시 조회해 주세요.',INVALID_CASE_DECISION:'현재 단계에서 선택한 처리를 할 수 없습니다.',INVALID_REPAIR_STATE:'현재 예약 상태에서 A/S를 처리할 수 없습니다.',REASON_REQUIRED:'사유를 입력해 주세요.',INVALID_INPUT:'입력 내용 또는 선택 상태가 올바르지 않습니다.',NOT_READY:'기사 수리 완료 기록이 있는 예약만 A/S를 접수할 수 있습니다.',ACTION_PENDING:'처리 중인 요청이 있습니다.',RESP_UNVERIFIED:'서버 응답을 확인할 수 없습니다. 상세 다시 조회 후 결과를 확인하세요.'});
const fail=code=>new Error(code);
const keyOf=x=>typeof x==='string'&&ID.test(x)?x.toLowerCase():null;
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const versionOf=x=>Number.isInteger(x)&&x>=0&&x<=2147483647?x:null;
const has=(obj,key)=>typeof key==='string'&&Object.hasOwn(obj,key);
const checkedTime=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(x)&&Number.isFinite(Date.parse(x))?x:null;
const txt=(x,max,required=false)=>{const v=typeof x==='string'?x.trim():'';if((required&&!v)||v.length>max||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v))throw fail(required&&!v?'REASON_REQUIRED':'INVALID_INPUT');return v;};
function checkedRole(x){if(!ROLES.has(x))throw fail('INVALID_INPUT');return x;}
function checkedID(x){const v=keyOf(x);if(!v)throw fail('INVALID_INPUT');return v;}
function caseView(x){const id=keyOf(x?.id);if(!id||x.kind!=='AFTERCARE'||!has(CASE_STATES,x.status))return null;return Object.freeze({id,status:x.status,workerStatus:has(WORKER_STATES,x.worker_status)?x.worker_status:null,eligibility:has(ELIGIBILITY,x.as_eligibility)?x.as_eligibility:null,openedAt:checkedTime(x.opened_at),endsAt:checkedTime(x.as_ends_at)});}
function bookingBase(x){const id=keyOf(x?.booking_id),version=versionOf(x?.version);if(!id||version===null)throw fail('RESP_UNVERIFIED');return {id,version,slotStart:checkedTime(x.slot_start),workerDone:checkedTime(x.worker_done_at),workStatus:has(WORK_STATES,x.work_status)?x.work_status:null,hasCase:x.has_open_case===true};}
export function buildAftercareRead(role,booking=null){return {p_role:checkedRole(role),p_booking:booking===null?null:checkedID(booking),p_evidence:null};}
export function sanitizeAftercareList(raw){if(!Array.isArray(raw)||raw.length>100)throw fail('RESP_UNVERIFIED');const ids=new Set();return raw.map(x=>{const out=bookingBase(x);if(ids.has(out.id))throw fail('RESP_UNVERIFIED');ids.add(out.id);return Object.freeze(out);});}
export function sanitizeAftercareBooking(raw,requested){if(!isObject(raw)||!Array.isArray(raw.cases)||raw.cases.length>1000)throw fail('RESP_UNVERIFIED');const out=bookingBase(raw);if(out.id!==checkedID(requested))throw fail('RESP_UNVERIFIED');const cases=raw.cases.map(caseView).filter(Boolean),ids=new Set(cases.map(x=>x.id));if(ids.size!==cases.length)throw fail('RESP_UNVERIFIED');return Object.freeze({...out,cases:Object.freeze(cases)});}
export function buildAftercareAction({role,booking,action,caseId,reason,reference}){
 checkedRole(role);const id=checkedID(booking?.id),version=versionOf(booking?.version);if(version===null)throw fail('INVALID_INPUT');
 const body={p_booking:id,p_action:action,p_version:version,p_data:{}};
 if(action==='aftercare'){
  if(role!=='customer')throw fail('ACCESS_DENIED');if(!booking.workerDone)throw fail('NOT_READY');
  body.p_data.reason=txt(reason,1000,true);const ref=txt(reference,250);if(ref)body.p_data.reference=ref;
 }else if(action==='case_note'||action==='case_worker_update'){
  const cid=checkedID(caseId),c=booking.cases?.find(x=>x.id===cid);if(!c||c.status==='RESOLVED')throw fail('INVALID_CASE_DECISION');
  body.p_data={case_id:cid,reason:txt(reason,1000,true)};
  if(action==='case_worker_update'){
   if(role!=='worker')throw fail('ACCESS_DENIED');
   const decision=c.workerStatus==='AWAITING_WORKER'?'WORKER_REVIEWING':c.workerStatus==='WORKER_REVIEWING'?'WORKER_RESPONSE_RECORDED':null;
   if(!decision)throw fail('INVALID_CASE_DECISION');body.p_data.decision=decision;
  }
 }else throw fail('INVALID_INPUT');
 return body;
}
export function createAftercareSession({rpc,getAccount,confirmAction,random=globalThis.crypto}){
 let epoch=0,attempt=null,inflight=null;
 const account=()=>{const a=keyOf(getAccount());if(!a)throw fail('LOGIN_REQUIRED');return a;};
 const state=()=>({actor:account(),epoch});
 const stable=s=>{if(s.epoch!==epoch||s.actor!==keyOf(getAccount()))throw fail('ACCOUNT_CHANGED');};
 const clear=()=>{epoch++;attempt=null;inflight=null;};
 return Object.freeze({
  clear,
  async list(role){const s=state();const r=await rpc('jsb_w09_read',buildAftercareRead(role));stable(s);return sanitizeAftercareList(r);},
  async read(role,id){const s=state();const r=await rpc('jsb_w09_read',buildAftercareRead(role,id));stable(s);return sanitizeAftercareBooking(r,id);},
  async command(params){
   const s=state(),body=buildAftercareAction(params);if(inflight)throw fail('ACTION_PENDING');
   if(typeof confirmAction!=='function'||!confirmAction(params.action))return null;stable(s);
   const fingerprint=JSON.stringify([s.actor,params.role,body]);
   if(attempt?.fingerprint!==fingerprint)attempt={fingerprint,key:checkedID(random.randomUUID())};
   const run={};inflight=run;
   try{
    const r=await rpc('jsb_w09_command',{...body,p_key:attempt.key});stable(s);
    if(!isObject(r)||keyOf(r.booking_id)!==body.p_booking||versionOf(r.version)===null||r.version<=body.p_version||!keyOf(r.case_id))throw fail('RESP_UNVERIFIED');
    attempt=null;return Object.freeze({version:r.version,caseId:keyOf(r.case_id)});
   }finally{if(inflight===run)inflight=null;}
  }
 });
}
const formatDate=x=>x?new Intl.DateTimeFormat('ko-KR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Seoul'}).format(new Date(x)):'일정 정보 없음';
const safeError=e=>(has(ERRORS,e?.code)?ERRORS[e.code]:has(ERRORS,e?.message)?ERRORS[e.message]:null)||'A/S 요청 결과를 확인하지 못했습니다. 로그인과 예약 상태를 확인한 뒤 다시 시도하세요.';
const CONFIRM=Object.freeze({aftercare:'선택한 시험 예약에 A/S를 접수합니까?',case_note:'선택한 시험 사례에 의견을 기록합니까?',case_worker_update:'선택한 시험 사례에 기사 처리 상태를 기록합니까?'});
export function mountAftercare({root,rpc,getAccount}){
 const doc=root.ownerDocument;
 const add=(parent,tag,label)=>{const e=doc.createElement(tag);if(label!==undefined)e.textContent=label;parent.append(e);return e;};
 const button=(parent,label)=>{const b=add(parent,'button',label);b.type='button';return b;};
 const option=(select,value,label)=>{const o=add(select,'option',label);o.value=value;return o;};
 const session=createAftercareSession({rpc,getAccount,confirmAction:a=>doc.defaultView?.confirm(CONFIRM[a])===true});
 const controls=add(root,'div');controls.className='actions';
 const roleLabel=add(controls,'label','이용 구분');const role=add(roleLabel,'select');
 option(role,'customer','고객 · 내 예약');option(role,'worker','기사 · 담당 예약');role.value='customer';
 const refresh=button(controls,'예약 목록 조회');
 const bookingLabel=add(controls,'label','대상 예약');const picker=add(bookingLabel,'select');
 const detailBtn=button(controls,'예약 상세 다시 조회');
 const msg=add(root,'p','로그인 후 예약 목록을 조회하세요.');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
 const detail=add(root,'div');detail.className='subpanel';
 let current=null,selection=0,busy=false;
 const say=t=>{msg.textContent=t;};
 const lock=on=>{busy=on;role.disabled=on;refresh.disabled=on;picker.disabled=on||picker.options.length<=1;detailBtn.disabled=on||!picker.value;for(const b of detail.querySelectorAll('button'))b.disabled=on;};
 const wipe=()=>{selection++;current=null;detail.replaceChildren();};
 const clearList=()=>{picker.replaceChildren();option(picker,'','예약을 선택하세요');picker.value='';};
 function reset(){session.clear();wipe();clearList();role.value='customer';lock(false);say('로그인 후 예약 목록을 조회하세요. 승인된 DEV 예약만 사용해 주세요.');}
 reset.reset=reset;reset();
 const appeal=(parent,caption,action,cid=null)=>{
  const p=add(parent,'div');p.className='subpanel';
  const label=add(p,'label',caption+' 사유 (개인정보 제외)');const reason=add(label,'textarea');reason.maxLength=1000;reason.rows=3;reason.required=true;
  const submit=button(p,caption);
  submit.addEventListener('click',()=>{
   if(!current||busy)return;
   const b=current,s=selection;lock(true);
   (async()=>{
    try{
     const r=await session.command({role:role.value,booking:b,action,caseId:cid,reason:reason.value});
     if(s!==selection||!r)return;
     reason.value='';current=null;detail.replaceChildren();
     say(caption+' 처리 완료. 사례 '+r.caseId.slice(0,8));
     try{const next=await session.read(role.value,b.id);if(s===selection){if(next.version<r.version)throw fail('RESP_UNVERIFIED');current=next;render();}}
     catch{if(s===selection)say(caption+' 처리 완료. 최신 상태를 보려면 예약 상세를 다시 조회하세요.');}
    }catch(e){if(s===selection)say(safeError(e));}
    finally{if(s===selection)lock(false);}
   })();
  });
 };
 function render(){
  detail.replaceChildren();if(!current)return;
  add(detail,'h3','예약 '+current.id.slice(0,8)+' · '+(WORK_STATES[current.workStatus]||'수리 상태 확인'));
  if(current.slotStart)add(detail,'p','방문 일정: '+formatDate(current.slotStart));
  if(role.value==='customer'&&current.workerDone)appeal(detail,'A/S 접수','aftercare');
  else if(role.value==='customer')add(detail,'p','기사 수리 완료가 기록된 예약에서 A/S를 접수할 수 있습니다.');
  if(!current.cases.length){add(detail,'p','등록된 A/S 사례가 없습니다.');return;}
  for(const c of current.cases){
   const card=add(detail,'article');card.className='subpanel';
   add(card,'h4','A/S '+c.id.slice(0,8)+' · '+CASE_STATES[c.status]);
   if(c.openedAt)add(card,'p','접수: '+formatDate(c.openedAt));
   if(c.workerStatus)add(card,'p',WORKER_STATES[c.workerStatus]);
   if(c.eligibility)add(card,'p',ELIGIBILITY[c.eligibility]+(c.endsAt?' · 종료 '+formatDate(c.endsAt):''));
   if(c.status==='RESOLVED')continue;
   appeal(card,'의견 추가','case_note',c.id);
   if(role.value==='worker'&&['AWAITING_WORKER','WORKER_REVIEWING'].includes(c.workerStatus))appeal(card,c.workerStatus==='AWAITING_WORKER'?'기사 검토 착수':'기사 처리 결과 기록','case_worker_update',c.id);
  }
 }
 async function read(){
  if(busy)return;const id=picker.value;if(!id){wipe();lock(false);say('대상 예약을 선택하세요.');return;}
  wipe();const s=selection;lock(true);say('예약 상세 조회 중입니다.');
  try{const b=await session.read(role.value,id);if(s===selection){current=b;render();say('예약과 A/S 상태를 확인했습니다.');}}
  catch(e){if(s===selection)say(safeError(e));}
  finally{if(s===selection)lock(false);}
 }
 detailBtn.addEventListener('click',read);picker.addEventListener('change',read);
 role.addEventListener('change',()=>{session.clear();wipe();clearList();lock(false);say('선택한 역할의 예약 목록을 조회하세요.');});
 refresh.addEventListener('click',async()=>{
  if(busy)return;wipe();clearList();const s=selection;lock(true);say('예약 목록 조회 중입니다.');
  try{const rows=await session.list(role.value);if(s!==selection)return;
   for(const b of rows)option(picker,b.id,'예약 '+b.id.slice(0,8)+' · '+formatDate(b.slotStart)+(b.hasCase?' · 검토 필요':''));
   say(rows.length?rows.length+'건을 찾았습니다. 대상 예약을 선택하세요.':'이 역할로 조회 가능한 예약이 없습니다.');
  }catch(e){if(s===selection)say(safeError(e));}
  finally{if(s===selection)lock(false);}
 });
 return reset;
}
