const ORIGIN='https://krcfrvwiasbgttdprptd.supabase.co';
const KEY='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, CODE=/^[0-9]{6}$/, INV=/^[0-9a-f]{64}$/;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const OPS='/rest/v1/rpc/jsb_provider_operator_';
const STATUS='/rest/v1/rpc/jsb_provider_reviewer_enrollment_status';
export function mount(doc=document,win=window,transport=fetch) {
 const el=k=>doc.getElementById(k), show=(k,on)=>el(k).hidden=!on, set=(k,s)=>{el(k).textContent=s}, value=(k)=>el(k).value;
 const msg=s=>set('message',s);
 let token=null, email=null, stage=null, factor=null, selection=null, qnetCase=null, qnetRevision=null, busy=false, epoch=0, timer, lifetime=0, resendAfter=0;
 async function req(path,body,t,keepalive=false) {
  const h={apikey:KEY,accept:'application/json'};
  if(t)h.authorization='Bearer '+t;
  if(body!==undefined)h['content-type']='application/json';
  const r=await transport(ORIGIN+path,{method:body===undefined?'GET':'POST',headers:h,body:body===undefined?undefined:JSON.stringify(body),
   credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(11000),keepalive});
  if(!r.ok)throw Object.assign(Error('DENIED'),{status:r.status});return r.status===204?null:await r.json();
 }
 function clearSecrets(){for(const k of ['password','invitation','code','recipient'])el(k).value='';set('setup-key','');set('issued','');show('setup',false);show('issued-wrap',false);}
 function close(text='처음 화면으로 돌아왔습니다.') {
  const t=token;epoch++;clearTimeout(timer);token=email=stage=factor=selection=qnetCase=qnetRevision=null;lifetime=0;clearSecrets();
  el('confirm').checked=false;el('cases').replaceChildren();el('qnet-cases').replaceChildren();el('qnet-checked').checked=false;el('approve-identity').checked=false;el('approve-scope').checked=false;set('qnet-history','');set('readiness','');
  show('account',true);for(const k of ['code-form','reviewer','operator','invite-form','exit','go','totp','qnet-start','qnet-form','qnet-approval','qnet'])show(k,false);msg(text);
  if(t)void req('/auth/v1/logout?scope=local',{},t,true).catch(()=>{});
 }
 function live(g,t) {if(g!==epoch||t!==token||(t&&Date.now()>=lifetime))throw Error('STALE');}
 function session(a) {
  if(typeof a?.access_token!=='string'||a.access_token.length>4096||!JWT.test(a.access_token)||!Number.isSafeInteger(a.expires_in)||a.expires_in<1)throw Error('AUTH');
  token=a.access_token;const ms=Math.min(a.expires_in,300)*1000;lifetime=Date.now()+ms;
  clearTimeout(timer);timer=setTimeout(()=>close('인증 시간이 지났습니다. 다시 로그인해 주세요.'),ms);
 }
 async function run(fn){if(busy)return;busy=true;const g=epoch;
  try{await fn(g);}catch{if(g===epoch)close('처리하지 못했습니다. 권한, 입력값 및 만료 여부를 확인해 다시 시도해 주세요. 코드를 만든 뒤 오류가 났다면 목록을 먼저 확인하세요.');}
  finally{busy=false;}}
 function beginCode(which,message) {stage=which;show('account',false);show('code-form',true);show('resend',which==='email');show('exit',true);set('prompt',message);el('code').focus();}
 async function reviewer(g,t) {
  const s=await req(STATUS,{},t);live(g,t);
  if(s?.enrolled!==true||s.customerAccess!==false||typeof s.factorReady!=='boolean'||typeof s.assigned!=='boolean')throw Error('REVIEWER');
  show('account',false);show('code-form',false);show('exit',true);show('reviewer',true);show('totp',!s.factorReady);show('go',s.assigned);show('qnet-start',s.assigned);
  msg(!s.factorReady?'이메일을 확인했습니다. 인증 앱을 한 번 연결해 주세요.':s.assigned?'심사 건을 배정받았습니다. 심사 화면에서 인증 앱 번호를 다시 확인합니다.':'등록을 마쳤습니다. 운영 담당자가 신청 건을 배정하면 심사할 수 있습니다.');
 }
 function button(parent,label,clicked){
  const b=doc.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',clicked);parent.append(b);
 }
 async function list(g,t) {
  const d=await req(OPS+'reviewer_queue',{},t);live(g,t);
  if(typeof d?.accepting!=='boolean'||!Array.isArray(d.cases)||d.cases.length>25||
   d.cases.some(c=>!UUID.test(c.applicant??'')||!Number.isSafeInteger(c.version)||c.version<1||
    (c.ready_reviewer!==null&&!UUID.test(c.ready_reviewer??''))||typeof c.assigned!=='boolean'||
    (c.invite_until!==null&&!Number.isFinite(Date.parse(c.invite_until)))))throw Error('LIST');
  const root=el('cases');root.replaceChildren();show('invite-form',false);selection=null;
  for(const c of d.cases) {
   const row=doc.createElement('article');const name='신청 '+c.applicant.slice(0,8).toUpperCase();
   const label=c.assigned?'심사자 배정됨':c.ready_reviewer?'심사자 이메일·인증 앱 확인됨':c.invite_until?'초대 코드 발급됨':'심사자 미등록';
   row.textContent=name+' · '+label;root.append(row);
   if(c.assigned)continue;
   if(c.ready_reviewer)button(row,'이 심사자 배정',()=>void run(async n=>{
    const t=token;live(n,t);if(!win.confirm(name+'에 신청자·운영자와 다른 독립 심사자를 지정하시겠습니까? 기사 승인이나 고객 자료 공개는 되지 않습니다.'))return;
    live(n,t);const r=await req(OPS+'activate_reviewer',{p_applicant:c.applicant,p_reviewer:c.ready_reviewer,p_version:c.version,p_independent:true},t);live(n,t);
    if(r?.assigned!==true||r.applicationApproved!==false)throw Error('ASSIGN');await list(n,t);msg('심사자를 배정했습니다. 기사 신청은 계속 심사 대기입니다.');
   }));
   else if(!c.invite_until&&d.accepting)button(row,'이 신청에 심사자 초대',()=>{
    selection=c.applicant;set('chosen',name+'에 심사자 초대');el('confirm').checked=false;el('recipient').value='';show('invite-form',true);el('recipient').focus();
   });
  }
  show('account',false);show('code-form',false);show('operator',true);show('exit',true);
  msg(d.accepting?(d.cases.length?'기사 신청과 별도 심사자의 등록 여부를 확인하세요.':'배정할 기사 신청이 없습니다.'):'초대 코드 발급은 잠겨 있습니다. 기존 배정 상태만 확인할 수 있습니다.');
 }
 const QNET='/rest/v1/rpc/jsb_provider_independent_qnet_check';
 const outcomes={MATCHED:'일치',MISMATCH:'불일치',UNVERIFIED:'확인되지 않음'};
 const modes={QNET_CERT:'상장형 자격증',QNET_STATEMENT:'자격취득사항 확인서'};
 function showCheck(r){
  if(r?.applicationApproved!==false||r.workActive!==false||r.customerAccess!==false||
   (r.result!==null&&(!Object.hasOwn(outcomes,r.result)||!Object.hasOwn(modes,r.method)||!Number.isFinite(Date.parse(r.checkedAt)))))
   throw Error('CHECK');
  if(r.result!==null&&(!Number.isSafeInteger(r.revision)||r.revision<1||r.revision>8))throw Error('CHECK');
  qnetRevision=r.result==='MATCHED'&&Date.now()-Date.parse(r.checkedAt)<86400000?r.revision:null;
  show('qnet-approval',qnetRevision!==null);
  el('approve-identity').checked=false;el('approve-scope').checked=false;
  set('qnet-history',r.result===null?'아직 기록된 확인 결과가 없습니다.':'최근 기록: '+modes[r.method]+' · '+outcomes[r.result]);
 }
 async function qnetList(g,t){
  const rows=await req('/rest/v1/rpc/jsb_provider_independent_cases',{},t);live(g,t);
  if(!Array.isArray(rows)||rows.length>25||rows.some(x=>!UUID.test(x.applicant??'')||!Number.isSafeInteger(x.version)||x.version<1))throw Error('CASES');
  const div=el('qnet-cases');div.replaceChildren();qnetCase=qnetRevision=null;show('qnet-form',false);show('qnet-approval',false);
  const available=rows.filter(x=>x.evidence_kind==='LICENSE');
  for(const c of available)button(div,'신청 '+c.applicant.slice(0,8).toUpperCase(),()=>void run(async n=>{
   const v=token;live(n,v);const r=await req(QNET,{p_applicant:c.applicant,p_version:c.version},v);live(n,v);
   qnetCase=c;el('qnet-checked').checked=false;el('qnet-result').value='';set('qnet-case','신청 '+c.applicant.slice(0,8).toUpperCase());
   showCheck(r);show('qnet-form',true);
  }));
  show('code-form',false);show('qnet',true);show('reviewer',false);show('exit',true);
  msg(available.length?'국가기술자격증 확인 결과를 기록할 신청을 선택하세요.':'배정된 신청 중 자격증을 증빙 종류로 선택한 건이 없습니다.');
 }
 el('qnet-start').addEventListener('click',()=>void run(async g=>{
  const t=token;live(g,t);const u=await req('/auth/v1/user',undefined,t);live(g,t);
  factor=u?.factors?.find?.(f=>f.status==='verified'&&f.factor_type==='totp'&&UUID.test(f.id??''))?.id;
  if(!factor)throw Error('MFA');
  show('reviewer',false);beginCode('qnet','배정된 심사자의 인증 앱 번호를 입력하세요.');
 }));
 el('qnet-form').addEventListener('submit',e=>{e.preventDefault();void run(async g=>{
  const t=token,c=qnetCase,m=value('qnet-method'),r=value('qnet-result');live(g,t);
  if(!c||!Object.hasOwn(modes,m)||!Object.hasOwn(outcomes,r)||!el('qnet-checked').checked)throw Error('CHECK');
  const x=await req(QNET,{p_applicant:c.applicant,p_version:c.version,p_method:m,p_result:r,p_checked:true},t);live(g,t);
  showCheck(x);el('qnet-checked').checked=false;msg(x.saved?'공식 조회 결과만 기록했습니다. 기사 자격이 자동 승인되지는 않습니다.':'같은 확인 결과가 이미 기록돼 있습니다.');
 });});
 el('qnet-approval').addEventListener('submit',e=>{e.preventDefault();void run(async g=>{
  const t=token,c=qnetCase,rev=qnetRevision;live(g,t);
  if(!c||!Number.isSafeInteger(rev)||!el('approve-identity').checked||!el('approve-scope').checked)throw Error('APPROVAL');
  if(!win.confirm('이 신청의 기사 자격을 승인하시겠습니까? 활동과 고객 자료 접근은 열리지 않습니다.'))return;
  live(g,t);
  const x=await req('/rest/v1/rpc/jsb_provider_independent_qnet_approve',{p_applicant:c.applicant,p_version:c.version,p_revision:rev,p_identity_confirmed:true,p_scope_confirmed:true},t);
  live(g,t);if(x?.status!=='approved'||x.version!==c.version+1||x.workActive!==false||x.customerAccess!==false)throw Error('APPROVAL');
  await qnetList(g,t);msg('기사 자격 승인을 기록했습니다. 기사 활동과 고객 자료 접근은 열지 않았습니다.');
 });});
 el('mode').addEventListener('change',()=>{
  const signup=value('mode')==='enroll', needsPassword=value('mode')!=='resume';show('password-wrap',needsPassword);el('password').required=needsPassword;el('password').value='';show('invitation-wrap',signup);el('invitation').required=signup;el('invitation').value='';
  el('password').autocomplete=signup?'new-password':'current-password';el('password').minLength=signup?12:1;
 });
 el('account').addEventListener('submit',e=>{e.preventDefault();void run(async g=>{
  const mode=value('mode'),pw=value('password');email=value('email').trim().toLowerCase();
  if(!['login','operator','enroll','resume'].includes(mode)||!email||(mode!=='resume'&&!pw)||new TextEncoder().encode(pw).length>72)throw Error('INPUT');
  const invite=value('invitation');clearSecrets();
  if(mode==='resume'){beginCode('email','이미 받은 이메일 인증번호를 입력하거나 이메일을 다시 받으세요.');return;}
  if(mode==='enroll') {
   if(!INV.test(invite)||pw.length<12)throw Error('INPUT');
   const x=await req('/auth/v1/signup',{email,password:pw,data:{jsb_reviewer_invite:invite}});
   live(g,null);if(x?.access_token){token=x.access_token;throw Error('EMAIL_CONFIRMATION');}
   resendAfter=Date.now()+60000;beginCode('email','이메일로 받은 6자리 인증번호를 입력하세요. 메일함과 스팸함을 확인해 주세요.');return;
  }
  const a=await req('/auth/v1/token?grant_type=password',{email,password:pw});live(g,null);session(a);
  const t=token;
  if(mode==='login'){await reviewer(g,t);return;}
  const u=await req('/auth/v1/user',undefined,t);live(g,t);
  factor=u?.factors?.find?.(f=>f.status==='verified'&&f.factor_type==='totp'&&UUID.test(f.id??''))?.id;
  if(!factor)throw Error('MFA');
  beginCode('operator','운영 담당자의 인증 앱에서 6자리 번호를 입력하세요.');
 });});
 el('totp').addEventListener('click',()=>void run(async g=>{
  const t=token;live(g,t);const f=await req('/auth/v1/factors',{factor_type:'totp',friendly_name:'집손봄 기사 심사'},t);live(g,t);
  if(!UUID.test(f?.id??'')||!(/^[A-Z2-7]{16,100}$/.test(f?.totp?.secret??'')))throw Error('MFA');
  factor=f.id;set('setup-key',f.totp.secret);show('setup',true);show('reviewer',false);
  beginCode('new-totp','인증 앱의 6자리 번호를 입력해 연결을 마치세요.');
 }));
 el('code-form').addEventListener('submit',e=>{e.preventDefault();void run(async g=>{
  const c=value('code'),t=token;el('code').value='';live(g,t);if(!CODE.test(c))throw Error('CODE');
  if(stage==='email'){
   let a;
   try{a=await req('/auth/v1/verify',{email,token:c,type:'email'});}
   catch(error){live(g,t);if([400,403,422,429].includes(error.status)){msg('인증번호를 확인해 주세요. 번호가 만료됐거나 받지 못했다면 이메일을 다시 요청하세요.');el('code').focus();return;}throw error;}
   live(g,t);session(a);await reviewer(g,token);return;
  }
  const step=stage;if(!['operator','new-totp','qnet'].includes(step)||!UUID.test(factor??''))throw Error('MFA');
  const path='/auth/v1/factors/'+factor;const ch=await req(path+'/challenge',{},t);live(g,t);if(!UUID.test(ch?.id??''))throw Error('MFA');
  const a=await req(path+'/verify',{challenge_id:ch.id,code:c},t);live(g,t);session(a);set('setup-key','');show('setup',false);
  if(step==='operator')await list(g,token);else if(step==='qnet')await qnetList(g,token);else await reviewer(g,token);
 });});
 el('invite-form').addEventListener('submit',e=>{e.preventDefault();void run(async g=>{
  const t=token;live(g,t);if(!UUID.test(selection??'')||!el('confirm').checked)throw Error('CASE');
  const before=value('recipient').trim();clearSecrets();
  const key=Array.from(win.crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  const r=await req(OPS+'make_reviewer_invite',{p_applicant:selection,p_email:before,p_token:key,p_independent:true},t);live(g,t);
  if(r?.issued!==true||r.notified!==false||r.assigned!==false||r.customerAccess!==false)throw Error('INVITE');
  await list(g,t);live(g,t);set('issued',key);show('issued-wrap',true);msg('코드를 만들었습니다. 자동 발송되지 않았습니다.');
 });});
 el('resend').addEventListener('click',()=>void run(async g=>{
  if(stage!=='email'||!email||token)throw Error('STATE');
  if(Date.now()<resendAfter){msg('재발송은 1분 간격으로 요청할 수 있습니다.');return;}
  resendAfter=Date.now()+60000;
  try{await req('/auth/v1/resend',{email,type:'signup'});}
  catch(error){if(![400,403,422,429].includes(error.status))throw error;}
  live(g,null);msg('등록된 이메일이면 인증 메일을 다시 받을 수 있습니다. 받은 편지함과 스팸함을 확인하세요.');
 }));
 el('check-readiness').addEventListener('click',()=>void run(async g=>{
  const t=token;live(g,t);if(el('operator').hidden)throw Error('ROLE');
  set('readiness','조회 중입니다.');
  let r;
  try{r=await req(OPS+'release_readiness',{},t);live(g,t);}
  catch{if(g===epoch)set('readiness','준비 상태를 조회하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');return;}
  const keys=['pending','qualified','active','reviewedRegions','currentRates'];
  if(r?.changesApplied!==false||typeof r.eligibilityPolicy!=='boolean'||keys.some(k=>!Number.isSafeInteger(r[k])||r[k]<0)){
   set('readiness','준비 상태를 확인하지 못했습니다.');return;
  }
  set('readiness','자격 대기 '+r.pending+'건 · 자격 승인 '+r.qualified+'명 · 활동 가능 '+r.active+'명 · 검토된 지역 '+r.reviewedRegions+'곳 · 적용 요금 '+r.currentRates+'종 · 활동 기준 '+(r.eligibilityPolicy?'등록됨':'미등록')+'. 이 조회로 기사 활동, 사진 공유, 예약이 열리지는 않습니다.');
 }));
 el('refresh').addEventListener('click',()=>void run(g=>list(g,token)));
 el('exit').addEventListener('click',()=>close());
 win.addEventListener('pagehide',()=>close(''));
}
if(typeof document!=='undefined')mount();
