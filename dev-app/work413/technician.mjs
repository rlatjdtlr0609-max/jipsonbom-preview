const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,CODE=/^[A-Z0-9_-]{1,64}$/;
const states={pending:'가입 심사 대기',approved:'가입 승인',rejected:'가입 반려',revoked:'가입 승인 회수'};
const reviews={approve:'활동조건 승인',reject:'활동조건 반려',pause:'활동 일시중지'};
const has=(m,k)=>typeof k==='string'&&Object.hasOwn(m,k);
const err=e=>[e?.code,e?.message].find(x=>typeof x==='string'&&/^[A-Z_]{3,75}$/.test(x));
function kst(x){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x))return null;const d=new Date(x+':00+09:00');return Number.isFinite(+d)&&new Date(+d+32400000).toISOString().slice(0,16)===x?d.toISOString():null;}
export function mountTechnician({root,rpc,getAccount}){
 const doc=root.ownerDocument,add=(p,t,x)=>{const n=doc.createElement(t);if(x!==undefined)n.textContent=x;p.append(n);return n;};
 const button=(p,x,fn)=>{const n=add(p,'button',x);n.type='button';n.addEventListener('click',fn);return n;};
 const field=(p,t,x,type)=>{const n=add(add(p,'label',x),t);if(type)n.type=type;return n;};
 const actor=()=>{const a=getAccount();return typeof a==='string'&&UUID.test(a)?a.toLowerCase():null;};
 const owned=(d,a)=>d?.worker_id?.toLowerCase?.()===a&&has(states,d.application_status)&&Number.isSafeInteger(d.version)&&d.version>=0&&d.version<2147483647;
 let epoch=0,busy=false,own=null,pending=null,rc=new Set(),sc=new Set();
 root.replaceChildren();add(root,'h2','기사 가입신청 · 내 활동조건 (DEV)');
 add(root,'p','승인된 시험계정과 합성 자료만 사용하세요. 실제 자격증·신분증은 업로드하지 마세요. 가입 승인과 활동조건 심사는 별도입니다.');
 const status=add(root,'p'),summary=add(root,'p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const tell=x=>status.textContent=x;
 const refresh=button(root,'내 기사 심사 상태 조회',()=>run(load));
 const app=add(root,'form'),appConsent=field(app,'input','이 이메일 인증 계정으로 DEV 기사 가입신청을 제출합니다.','checkbox');appConsent.required=true;
 const apply=add(app,'button','기사 가입신청 제출');apply.type='submit';
 const form=add(root,'form');add(form,'h3','내 기술 · 활동지역 · 근무시간 제출');
 const skills=field(form,'select','기술 (복수 선택)'),regions=field(form,'select','지역 (복수 선택)');skills.multiple=regions.multiple=true;
 const start=field(form,'input','활동 시작 (한국시간)','datetime-local'),end=field(form,'input','활동 종료 (한국시간)','datetime-local');start.required=end.required=true;
 const privacy=field(form,'input','개발용 활동조건·동의를 심사 목적으로 저장하는 데 동의합니다. 실제 개인정보를 입력하지 않습니다.','checkbox');
 const activity=field(form,'input','활동조건과 기사 귀책 A/S 책임을 확인했으며, 승인 전 업무 접근이 제한됨에 동의합니다.','checkbox');
 privacy.required=activity.required=true;
 const submit=add(form,'button','동의하고 활동조건 제출');submit.type='submit';
 const retry=button(form,'동일 제출 재확인',()=>run(send));
 function gate(){const a=actor(),ready=!!a&&!!own&&!busy&&!pending&&sc.size>0&&rc.size>0;refresh.disabled=!a||busy||!!pending;apply.disabled=appConsent.disabled=!a||busy||!!own||!!pending;for(const e of [skills,regions,start,end,privacy,activity,submit])e.disabled=!ready;retry.hidden=!pending;retry.disabled=!a||busy||!pending;}
 function reset(){epoch++;busy=false;own=pending=null;sc.clear();rc.clear();summary.textContent='';skills.replaceChildren();regions.replaceChildren();form.reset();app.reset();form.hidden=true;app.hidden=false;tell(actor()?'내 상태를 조회하거나 기사 가입신청을 제출하세요.':'로그인 후 이용할 수 있습니다.');gate();}
 async function run(fn){const a=actor(),mark=epoch;if(!a){reset();return;}if(busy)return;busy=true;gate();const live=()=>mark===epoch&&actor()===a;try{await fn(a,live);}catch(e){if(live())tell(err(e)==='WORKER_APPLICATION_REQUIRED'?'기사 가입신청을 먼저 제출하세요.':'업무 처리 결과를 확인하지 못했습니다. 내 상태를 다시 확인하세요.');}finally{if(live()){busy=false;gate();}else if(mark===epoch)reset();}}
 function options(el,rows,key,selected){const set=new Set();el.replaceChildren();for(const row of Array.isArray(rows)?rows:[]){const v=row?.[key];if(typeof v!=='string'||!CODE.test(v)||set.has(v))continue;set.add(v);const o=add(el,'option',(typeof row.label==='string'?row.label.slice(0,100)+' · ':'')+v);o.value=v;o.selected=Array.isArray(selected)&&selected.includes(v);}return set;}
 async function load(a,live,feedback){tell('본인 기사 상태를 조회 중입니다.');const d=await rpc('jsb_w06_operations_read',{p_resource:'own_worker_preferences',p_target:null});if(!live())return;if(!owned(d,a))throw Error('INVALID_WORKER_STATUS');own=d;app.hidden=true;form.hidden=false;const p=d.preferences,q=d.latest_review;summary.textContent=states[d.application_status]+' · '+(!p?'활동조건 미제출':q?.preferences_version!==p.version?'활동조건 심사 대기':q.correction_requested?'활동조건 보완 요청':has(reviews,q.decision)?reviews[q.decision]:'심사 상태 확인 필요');sc.clear();rc.clear();const [r,s]=await Promise.all([rpc('jsb_w05_management_read',{p_resource:'regions',p_target:null}),rpc('jsb_w05_management_read',{p_resource:'prices',p_target:null})]);if(!live())return;rc=options(regions,r,'code',p?.regions);sc=options(skills,s,'service_code',p?.skills);tell(rc.size&&sc.size?(feedback||'본인 상태를 확인했습니다. 기간 입력은 새 심사 제출입니다.'):'공식 기술 또는 검증 지역이 없어 활동조건 제출을 잠갔습니다.');}
 async function send(a,live){const request=pending;if(!request||request.account!==a)return;try{const r=await rpc('jsb_w06_submit_preferences',request.args);if(!live()||request!==pending)return;if(!r||r.version!==request.args.p_version+1)throw Error('REPLY_UNVERIFIED');pending=own=null;form.reset();form.hidden=true;tell('활동조건 제출 완료. 가입 승인과 활성화는 별도입니다. 내 상태를 다시 조회하세요.');}catch(e){if(!live()||request!==pending)return;const c=err(e);if(['STALE_VERSION','IDEMPOTENCY_CONFLICT'].includes(c)){pending=own=null;form.hidden=true;tell('상태가 변경되었습니다. 최신 상태를 다시 조회하세요.');}else if(['WORKER_PREFERENCES_REQUIRED','UNKNOWN_SKILL_OR_REGION','INVALID_AVAILABILITY','EXPLICIT_CONSENTS_REQUIRED','OWN_PREFERENCES_ONLY','WORKER_APPLICATION_REQUIRED'].includes(c)){pending=null;tell('제출이 거절되었습니다. 활동조건과 동의를 확인하세요.');}else tell('제출 결과가 불명확합니다. 동일 제출 재확인은 최초 요청을 그대로 사용합니다.');}}
 app.addEventListener('submit',e=>{e.preventDefault();if(!appConsent.checked||own||pending)return;return run(async(a,live)=>{const r=await rpc('jsb_apply',{p_kind:'worker'});if(!live())return;if(!has(states,r?.status)||!Number.isSafeInteger(r.version)||r.version<1)throw Error('APPLICATION_REPLY_UNVERIFIED');summary.textContent=states[r.status];app.hidden=true;appConsent.checked=false;try{await load(a,live,'가입신청 상태를 확인했습니다. 자격증빙과 관리 심사는 별도입니다.');}catch{if(live())tell('가입신청 상태는 확인했습니다. 내 상태 조회로 활동조건을 확인할 수 있습니다.');}});});
 form.addEventListener('submit',e=>{e.preventDefault();if(!own||pending)return;const sk=[...skills.selectedOptions].map(o=>o.value),rg=[...regions.selectedOptions].map(o=>o.value),s=kst(start.value),t=kst(end.value);if(!privacy.checked||!activity.checked||!sk.length||sk.length>100||!rg.length||rg.length>100||!sk.every(x=>sc.has(x))||!rg.every(x=>rc.has(x))||!s||!t||Date.parse(s)<=Date.now()||t<=s){tell('등록된 기술·지역, 두 동의, 미래 근무기간을 확인하세요.');return;}return run((a,live)=>{if(!owned(own,a))throw Error('OWN_PREFERENCES_ONLY');pending={account:a,args:{p_target:a,p_version:own.version,p_key:crypto.randomUUID(),p_data:{skills:sk,regions:rg,availability:[{start:s,end:t}],consent:true,privacy_consent:true,activity_consent:true,consent_version:'work06-dev-v1'}}};return send(a,live);});});
 reset();return reset;
}
