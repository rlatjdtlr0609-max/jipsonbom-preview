import {createDevRpc} from './work413/dev-rpc.mjs?v=work418';
import {mountAftercare} from './work413/aftercare.mjs';
import {mountTechnician} from './work413/technician.mjs';
import {mountCompany} from './work413/company.mjs?v=work418';
import {createWork376Client} from './work376/workflow-client.mjs?v=work407';
import {createWork391Auth} from './work391/dev-auth-rest.mjs?v=work407';
import {createWork391DevController} from './work391/dev-controller.mjs?v=work417';
import {WORK391_SUPABASE_ORIGIN,WORK391_PUBLISHABLE_KEY} from './work391/dev-public-config.mjs';

// WORK417: display mode only, never a permission grant.
const customer=new URL(location.href).searchParams.get('view')==='customer';
if(customer){
 document.documentElement.dataset.view='customer';
 const target=location.hash.slice(1);if(/^[a-z0-9-]+$/i.test(target))requestAnimationFrame(()=>document.getElementById(target)?.scrollIntoView({block:'start'}));
 const form=document.getElementById('repair-complete-form');
 const select=form?.elements.operation;
 if(select){const keep=new Set(['labor_agree','customer_confirm','payment_report']);for(const o of select.options){o.hidden=!keep.has(o.value);o.disabled=!keep.has(o.value);o.defaultSelected=o.value==='payment_report';}select.value='payment_report';}
}

const supabase=createWork391Auth();
// Disabled unless the existing DEV project has an explicitly approved
// SMS provider or secure test-OTP configuration. Never read this from a URL
// query parameter, user-controlled storage, or an unsigned API response.
const WORK396_PHONE_OTP_CONFIGURED=false;
const client=createWork376Client({supabase,phoneOtpEnabled:WORK396_PHONE_OTP_CONFIGURED});
const dev=createWork391DevController({workflow:client,auth:supabase.auth});
const $=id=>document.getElementById(id);
const validId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
let selected=null,account=null,signupReady=false,work418Rpc=null;
const work413Resets=[];const resetWork413=()=>work413Resets.forEach(reset=>reset());
let evidenceAttempt=null,repairAttempt=null;
let viewRevision=0,detailRequest=0,paymentContext=0;
let lastOtpRequest=0,otpRequestedFor=null;
const stableView=stamp=>{if(stamp!==viewRevision)throw Error('WORK394_VIEW_CHANGED');};
const status=(id,txt)=>{$(id).textContent=txt;};
const humanError=e=>{
 const code=typeof e?.message==='string'&&/^[A-Z0-9_]{3,75}$/.test(e.message)
  ?e.message:'DEV_OPERATION_FAILED';
 return ({
  CUSTOMER_VIEW_REQUIRED:'본인 접수의 견적 또는 방문 일정을 먼저 조회하세요.',
  CUSTOMER_VIEW_STALE:'조회 후 작업 내용이 변경되었습니다. 다시 조회하고 확인하세요.',
  WORK391_LOGIN_REQUIRED:'로그인 후 다시 이용하세요.',
  LOGIN_REQUIRED:'로그인 후 다시 이용하세요.',
  WORK391_IDENTITY_MISMATCH:'계정 정보가 일치하지 않습니다. 다시 로그인하세요.',
  WORK392_SESSION_CHANGED:'다른 계정으로 전환되거나 로그아웃되어 이전 작업 결과를 폐기했습니다.',
  WORK392_COMMAND_ALREADY_IN_PROGRESS:'이미 다른 견적 또는 예약 처리를 진행 중입니다. 결과를 확인한 뒤 다시 요청하세요.',
  WORK394_VIEW_CHANGED:'계정 또는 선택한 작업이 바뀌어 이전 응답을 화면에 표시하지 않았습니다.',
  VERIFIED_EMAIL_AND_PHONE_REQUIRED:'이메일과 휴대전화 인증이 필요합니다. 현재 SMS 기능은 비활성입니다.',
  PHONE_OTP_PROVIDER_NOT_CONFIGURED:'DEV 전화인증 공급자/테스트번호가 승인되지 않아 문자 발송은 잠겨 있습니다.',
  PHONE_OTP_EXPLICIT_CONSENT_REQUIRED:'문자 전송은 사용자가 직접 인증번호 요청을 눌러야 합니다.',
  PHONE_OTP_REQUEST_FAILED:'인증번호 요청에 실패했습니다. DEV SMS 구성을 확인하세요.',
  PHONE_OTP_VERIFICATION_FAILED:'인증번호를 확인할 수 없습니다.',
  PHONE_OTP_VERIFICATION_NOT_CONFIRMED:'실제 Supabase 사용자정보에서 휴대전화 인증 완료를 확인하지 못했습니다.',
  PHONE_OTP_INVALID:'인증번호 6자리를 정확히 입력하세요.',
  PHONE_OTP_COOLDOWN:'인증번호 재요청은 60초 이후 가능합니다.',
  PHONE_OTP_NOT_REQUESTED:'먼저 해당 번호로 인증번호를 요청하세요.',
  WORKFLOW_STATE_NOT_READY:'현재 작업상태에서는 이 명령을 실행할 수 없습니다. 다시 조회하세요.',
  WORKFLOW_API_FAILED:'DEV API 응답 확인에 실패했습니다.',
  OFFICIAL_TARIFF_RELEASE_OR_ROUNDING_PENDING:'공식단가 승인 또는 반올림 정책이 미확정입니다.',
  CASH_HOLD_FAILED:'가상캐시 보류를 진행할 수 없습니다.',
  SCHEDULE_CONFLICT:'방문시간 충돌입니다.',
  STALE_VERSION:'작업정보가 변경되었습니다. 다시 조회한 뒤 요청하세요.',
  WORKER_ONLY:'승인된 해당 기사 계정에서만 실행할 수 있습니다.',
  CUSTOMER_ONLY:'해당 수리요청의 고객 계정에서만 승인할 수 있습니다.',
  COUNTERPART_REQUIRED:'방문시간은 제안한 본인이 아닌 상대방이 확정해야 합니다.',
  BOOKING_UNAVAILABLE:'예약시간 또는 기사 상태를 확인한 후 다시 요청하세요.',
  PRICE_RECONFIRMATION_REQUIRED:'예약 당시 공식 수리단가와 기사 확인 내역이 일치하지 않습니다.',
  OFFICIAL_PRICE_UNAVAILABLE:'승인된 집손봄 공식 수리단가를 확인할 수 없습니다.',
  ROUNDING_POLICY_PENDING:'이용료 반올림 기준이 승인되지 않아 예약을 확정할 수 없습니다.',
  CASH_INSUFFICIENT:'기사 가상캐시 잔액이 부족해 예약을 확정할 수 없습니다.',
  BOOKING_POLICY_PENDING:'예약·가상캐시 보류 정책 검증이 완료되지 않았습니다.',
  QUOTE_UNAVAILABLE:'견적의 유효기간이 지났거나 승인할 수 없는 상태입니다.',
  WORKER_INELIGIBLE:'관리자 승인과 활동지역 조건을 충족한 기사만 진행할 수 있습니다.',
  PHOTO_NOT_READY:'승인된 사진 검역 서버 및 정책 연결이 필요합니다.',
  INVALID_PAYMENT_REPORT:'신고 UUID·금액·방식·실제 발생 일시를 확인하세요.',
  INVALID_PHOTO_INPUT:'예약, 증빙 UUID와 검토 내용을 확인하세요.',
  INVALID_PHOTO_FILE:'8MB 이하 JPEG 또는 PNG 파일을 선택하세요.',
  PHOTO_REQUEST_FAILED:'사진 서버 처리 결과를 확인할 수 없습니다.',
  PHOTO_SCANNER_OR_POLICY_NOT_READY:'실제 사진 서비스가 잠겨 있습니다.',
  DEV_EVIDENCE_SCOPE_DENIED:'승인된 DEV 시험 예약 및 등록·검토 계정에서만 사용할 수 있습니다.',
  INVALID_DEV_EVIDENCE:'합성 증빙 입력값을 확인하세요.',
  ACCESS_DENIED:'해당 계정에는 이 작업을 수행할 권한이 없습니다.',
  CONFLICT:'작업상태 또는 예약시간이 변경됐습니다. 재조회 후 요청하세요.',
  EMAIL_INVALID:'이메일을 확인하세요.',
  SIGNUP_EMAIL_NOT_ALLOWED:'현재 DEV 인증메일 발송 대상 제한이 있습니다. 승인된 시험 주소 또는 운영 메일 발송 설정이 필요합니다.',
  SIGNUP_EMAIL_RATE_LIMITED:'인증메일 발송 한도에 도달했습니다. 반복 신청하지 말고 발송 설정을 확인하세요.',
  SIGNUP_REJECTED:'회원가입이 거절되었습니다. 인증메일 설정을 확인하세요.',
  LOGIN_FAILED:'입력한 이메일과 비밀번호로 로그인할 수 없습니다. 집손봄 개발계정에 등록한 비밀번호를 확인하세요.',
  LOGIN_RATE_LIMITED:'로그인 시도가 일시 제한됐습니다. 잠시 후 다시 시도하세요.',
  LOGIN_NETWORK_ERROR:'인증 서버의 응답을 받지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요.',
  SUPABASE_AUTH_UNAVAILABLE:'Supabase 로그인/인증 요청에 실패했습니다.',
  WORK398_BUSINESS_PROFILE_UNAVAILABLE:'이메일·비밀번호 인증은 처리됐지만 DEV 업무 서버 정보를 확인하지 못했습니다. 비밀번호 변경 대신 「내 인증상태 확인」으로 재시도하세요.',
  INTAKE_SAVE_NOT_VERIFIED:'서버에서 접수 저장을 확인하지 못했습니다.',
  OFFICIAL_TARIFF_ACK_NOT_VERIFIED:'공식단가 확인 요청을 서버에서 승인하지 않았습니다.'
 })[code]||('개발 API 상태: '+code);
};
function add(tag,parent,txt,klass){
 const el=document.createElement(tag);
 if(txt!==undefined)el.textContent=String(txt);
 if(klass)el.className=klass;
 parent.append(el);return el;
}
function facts(id,pairs){
 const root=$(id);root.replaceChildren();
 for(const [key,value] of pairs){
  const div=add('div',root);
  add('dt',div,key);add('dd',div,value==null?'확인 필요':String(value));
 }
}
function record(parent,text,onClick){
 const el=add('div',parent,undefined,'record');
 add('span',el,text);
 if(onClick){
  const b=add('button',el,'선택','outline');b.type='button';b.addEventListener('click',onClick);
 }
}
function trustedUUID(){const id=$('job-id').value.trim();if(!validId.test(id))throw Error('JOB_ID_INVALID');return id;}
function showIdentity(p){
 const priorAccount=account;account=p.account_id;if(priorAccount!==account)resetWork413();
 facts('identity-summary',[
  ['계정 UUID',p.account_id],
  ['이메일 인증',p.email_verified?'확인':'미완료'],
  ['휴대전화 인증',p.phone_verified?'확인':'미완료'],
  ['회원 수리접수',p.intake_ready?'DEV 시험 가능':'인증 필요'],
  ['실제 결제','차단']]);
 $('intake-submit').disabled=!p.intake_ready;
 $('intake-retry').disabled=!p.intake_ready; $('my-intakes').disabled=false;
 status('intake-message',p.intake_ready?'인증 완료 · 합성 시험정보로 접수할 수 있습니다.':!p.email_verified?'이메일 인증이 완료되어야 합니다.':WORK396_PHONE_OTP_CONFIGURED?'휴대전화 본인확인을 완료하세요.':'휴대전화 문자 인증이 열리지 않아 신규 고객은 여기서 접수할 수 없습니다. 기존 승인 시험계정만 사용할 수 있습니다.');
 // Signed-in account versus phone verification are separate decisions.
 $('login-state').dataset.state='authenticated';
 status('login-state',p.email_verified
  ?(p.phone_verified
    ?'로그인 성공 · 이메일·휴대전화 인증 완료'
    :'로그인 성공 · 이메일 인증 완료 · 휴대전화 인증 미완료 (수리접수는 제한)')
  :'로그인 성공 · 이메일 인증 미완료 (수리접수는 제한)');
 $('phone-otp-fields').disabled=!WORK396_PHONE_OTP_CONFIGURED||
  p.phone_verified===true;
}
async function guarded(id,fn,before='처리 중'){
 const element=$(id);const button=element?.tagName==='FORM'?
  element.querySelector('button[type=submit]'):element;
 const was=button?.disabled??false;
 const stamp=viewRevision;
 if(button)button.disabled=true;
 try{return await fn();}
 catch(e){
  if(stamp!==viewRevision)return null;
  if(['WORK391_LOGIN_REQUIRED','WORK391_IDENTITY_MISMATCH',
      'WORK392_SESSION_CHANGED','LOGIN_REQUIRED'].includes(e?.message))clearPrivateUI();
  const message=humanError(e);
  const target=id.startsWith('payment-read-')?'payment-report-message':id==='real-photo-form'?'real-photo-message':id==='repair-complete-form'?'repair-complete-message':id==='virtual-cash-read'?'virtual-cash-message':id==='dev-evidence-form'?'dev-evidence-message':id.startsWith('phone-otp-')?'phone-otp-message':
   id==='health-button'?'health-message':
   id.includes('intake')?'intake-message':
   id.includes('login')||id.includes('signup')||id.includes('logout')||id.includes('profile')?'auth-message':
   'workflow-message';
  status(target,message);
  if(id==='login-form'){
   $('login-state').dataset.state='failed';
   status('login-state','로그인 확인 불가 · '+message);
  }
  return null;
 }finally{
  if(button)button.disabled=['intake-submit','intake-retry'].includes(id)?!dev.isIntakeReady():id==='my-intakes'?!account:was;
 }
}
function clearPrivateUI(){
 viewRevision++;detailRequest++;paymentContext++;
 $('payment-booking-list')?.replaceChildren();if($('direct-payment-fields'))$('direct-payment-fields').open=false;
 evidenceAttempt=null;repairAttempt=null;
 if(typeof clearPhotoView==='function')clearPhotoView();
 $('repair-complete-form')?.reset();
 $('cancel-form')?.reset();
 $('virtual-cash-facts')?.replaceChildren();
 if($('virtual-cash-message'))status('virtual-cash-message','승인된 기사 시험계정으로 로그인 후 조회하세요.');
 if($('payment-report-message'))status('payment-report-message','예약 선택 후 신고 요약을 조회하세요.');
 if($('repair-complete-message'))status('repair-complete-message','시험 계정 로그인 후 사용하세요.');
 $('dev-evidence-form')?.reset();
 if($('dev-evidence-message'))status('dev-evidence-message','시험 계정 로그인 후 사용하세요.');
 lastOtpRequest=0;otpRequestedFor=null;
 $('phone-otp-fields').disabled=true;
 selected=null;account=null;resetWork413();
 $('intake-submit').disabled=true;$('intake-retry').disabled=true;$('my-intakes').disabled=true;
 status('intake-message','이메일·휴대전화가 확인된 시험계정으로 로그인 후 접수할 수 있습니다.');
 $('login-state').dataset.state='signed-out';
 status('login-state','로그인 전 · 시험계정 A/B의 이메일과 비밀번호로 로그인하세요.');
 for(const id of ['identity-summary','job-summary','intake-list','booking-list',
  'quote-list','job-list'])$(id).replaceChildren();
 for(const id of ['intake-form','quote-form','slot-form',
  'phone-otp-request-form','phone-otp-confirm-form'])$(id).reset();
 $('job-id').value='';
}
async function requestPhoneOtp(){
 const stamp=viewRevision;
 if(!WORK396_PHONE_OTP_CONFIGURED)
  throw Error('PHONE_OTP_PROVIDER_NOT_CONFIGURED');
 if(!dev.isIntakeReady()){
  // User may have an email-confirmed but phone-unverified login.
  await dev.status();
 }
 const form=$('phone-otp-request-form');
 if(!form.reportValidity())return;
 const phone=String(new FormData(form).get('phone')||'').trim();
 if(lastOtpRequest&&Date.now()-lastOtpRequest<60000)
  throw Error('PHONE_OTP_COOLDOWN');
 const r=await client.requestPhoneVerification({phone,userInitiated:true});
 stableView(stamp);
 if(r?.verified!==false||r?.status!=='PHONE_OTP_REQUESTED')
  throw Error('PHONE_OTP_REQUEST_FAILED');
 lastOtpRequest=Date.now();otpRequestedFor=phone;
 status('phone-otp-message','인증번호 요청을 접수했습니다. 수신한 6자리 번호를 입력하세요. 발송 여부는 실제 인증서비스 설정에 따릅니다.');
}
async function confirmPhoneOtp(){
 const stamp=viewRevision;
 if(!WORK396_PHONE_OTP_CONFIGURED)
  throw Error('PHONE_OTP_PROVIDER_NOT_CONFIGURED');
 const form=$('phone-otp-confirm-form');
 if(!form.reportValidity())return;
 const data=new FormData(form);
 const phone=String(data.get('phone')||'').trim();
 const otp=String(data.get('otp')||'').trim();
 if(phone!==otpRequestedFor)throw Error('PHONE_OTP_NOT_REQUESTED');
 const result=await client.confirmPhoneVerification({phone,otp});
 stableView(stamp);
 // Supabase /user and the existing WORK376 /me are the only authorities.
 if(result?.verified!==true)throw Error('PHONE_OTP_VERIFICATION_NOT_CONFIRMED');
 const account=await dev.status();
 stableView(stamp);
 form.reset();
 if(account.phone_verified!==true)
  throw Error('PHONE_OTP_VERIFICATION_NOT_CONFIRMED');
 otpRequestedFor=null;
 showIdentity(account);
 status('phone-otp-message','Supabase 실사용자정보와 DEV API에서 휴대전화 인증 완료를 확인했습니다.');
}
$('phone-otp-request-form').addEventListener('submit',e=>{
 e.preventDefault();
 guarded('phone-otp-request-form',requestPhoneOtp);
});
$('phone-otp-confirm-form').addEventListener('submit',e=>{
 e.preventDefault();
 guarded('phone-otp-confirm-form',confirmPhoneOtp);
});
async function syncMe(){
 const stamp=viewRevision;
 const p=await dev.status();
 stableView(stamp);
 showIdentity(p);status('auth-message','실제 DEV Supabase 인증 사용자 확인 완료 · 미확정 기능은 차단됩니다.');
 return p;
}
async function loadJob(id){
 const target=id||trustedUUID();
 const stamp=viewRevision,request=++detailRequest;
 const detail=await dev.details(target);
 stableView(stamp);
 if(request!==detailRequest || $('job-id').value.trim()!==target)
  throw Error('WORK394_VIEW_CHANGED');
 selected=detail;
 $('job-id').value=target;
 facts('job-summary',[['작업 UUID',detail.job.id],['업무상태',detail.job.state],
  ['서버 버전',detail.job.version],['견적 수',detail.quotes.length],
  ['방문 제안 수',detail.proposals.length],['예약상태',detail.booking?.status??'미확정']]);
 const root=$('quote-list');root.replaceChildren();
 for(const q of detail.quotes)
  record(root,'견적 #'+q.revision+' · '+(q.status??'')+' · '+(q.amount_krw??'미정')+'원');
 for(const p of detail.proposals)
  record(root,'방문 #'+p.revision+' · '+(p.status??'')+' · '+(p.slot_start??'')+' ~ '+(p.slot_end??''));
 status('workflow-message','실제 서버 작업정보를 조회했습니다. 작업 권한은 서버가 최종 판단합니다.');
 return detail;
}
async function act(action,data={}){
 const stamp=viewRevision,id=trustedUUID();
 const isDecision=['accept_quote','reject_quote','accept_slot'].includes(action);
 if(isDecision&&(selected?.job?.id!==id||!Number.isInteger(selected.job.version)))throw Error('CUSTOMER_VIEW_REQUIRED');
 const r=await dev.command(id,action,data,isDecision?selected.job.version:null);
 stableView(stamp);
 status('workflow-message','서버 명령 확인: '+r.command+' · 버전 '+r.version+' · 상태 '+(r.state??'확인 중'));
 await loadJob(id);
}
async function health(){
 await guarded('health-button',async()=>{
  const result=await fetch(WORK391_SUPABASE_ORIGIN+'/functions/v1/jsb-dev-app-preview/api/health',{
   method:'GET',headers:{accept:'application/json'},mode:'cors',credentials:'omit',
   redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)
  });
  const data=await result.json();
  if(result.status!==200||data.status!=='ok'||data.mode!=='DEV_ONLY'||
   data.production!==false||data.real_pg!==false||data.cash_sales!==false)
   throw Error('WORKFLOW_API_FAILED');
  status('health-message','DEV Edge API 응답 확인 · 실제 결제/현금성 캐시 차단');
 });
}
$('health-button').addEventListener('click',health);
async function checkSignupReadiness(){
 const form=$('signup-form'),fields=$('dev-signup-fields');
 signupReady=false;fields.disabled=true;form.setAttribute('aria-disabled','true');
 try{
  const r=await fetch(WORK391_SUPABASE_ORIGIN+'/auth/v1/settings',{headers:{apikey:WORK391_PUBLISHABLE_KEY},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});
  const s=await r.json();
  if(r.status!==200||s.disable_signup!==false||s.external?.email!==true||s.mailer_autoconfirm!==false)throw Error('DEV_SIGNUP_NOT_READY');
  signupReady=true;fields.disabled=false;form.setAttribute('aria-disabled','false');
  status('dev-signup-state','DEV 가입 서버 연결 확인 · 인증메일 수신 여부는 확인되지 않았습니다. 기존 승인 시험계정은 로그인하세요.');
 }catch{status('dev-signup-state','DEV 이메일 인증 구성 확인 불가 · 회원가입 잠금');}
}
$('signup-form').addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget;const data=new FormData(form);
 if(!signupReady||!form.reportValidity()||data.get('devOnly')===null){status('auth-message','DEV 시험 이용에 동의하고 이메일 인증 가능 상태를 확인하세요.');return;}
 clearPrivateUI();
 await guarded('signup-form',async()=>{
  const reply=await dev.signUp({email:String(data.get('email')),password:String(data.get('password'))});
  form.elements.password.value='';
  if(reply.email_confirmation_required!==true){await dev.logout();clearPrivateUI();status('auth-message','이메일 인증 필수 정책과 응답이 일치하지 않아 가입 세션을 종료했습니다.');return;}
  status('auth-message',reply.email_confirmation_required
   ?'회원가입 요청 처리됨 · 인증메일 확인 후 로그인하세요.':'회원가입 계정 생성됨 · 이메일 및 휴대전화 상태 확인이 필요합니다.');
 });
 form.elements.password.value='';
});
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget;const data=new FormData(form);
 clearPrivateUI();
 await guarded('login-form',async()=>{
  const result=await dev.signIn({email:String(data.get('email')),password:String(data.get('password'))});
  selected=null;
  showIdentity(result.profile);
  status('auth-message',result.profile.phone_verified
   ?'로그인 및 DEV 사용자 조회 완료 · 허용된 개발기능만 사용 가능합니다.'
   :'로그인 완료 · 휴대전화 인증은 별도이며, 인증 전 수리접수·예약은 제한됩니다.');
 });
 form.elements.password.value='';
});
$('profile-button').addEventListener('click',()=>guarded('profile-button',syncMe));
$('logout-button').addEventListener('click',()=>guarded('logout-button',async()=>{
 clearPrivateUI();
 const result=await dev.logout();
 status('auth-message',result.remote_logout_verified?
  'DEV Supabase 로그아웃 확인 · 토큰을 브라우저 메모리에서 해제했습니다.':
  '브라우저 메모리에서 로그아웃했습니다. 원격 로그아웃 확인 실패: 기존 토큰은 만료 전까지 유효할 수 있습니다.');
}));
function intakeData(form){
 const f=new FormData(form);
 return {name:f.get('name'),phone:f.get('phone'),category:f.get('category'),
  description:f.get('description'),address:f.get('address'),
  terms:f.get('terms')!=null,privacy:f.get('privacy')!=null,
  contactConfirmed:f.get('contactConfirmed')!=null};
}
async function submitIntake(){
 if(!dev.isIntakeReady())return;
 const form=$('intake-form');if(!form.reportValidity())return;
 await guarded('intake-submit',async()=>{
  const stamp=viewRevision;
  const result=await dev.intake(intakeData(form));
  stableView(stamp);
  status('intake-message','서버 접수 저장 확인: '+result.id+' (DEV 시험 접수번호)');
  try{await loadIntakes();}catch{if(stamp===viewRevision)status('intake-message','서버 접수 저장 확인: '+result.id+' (DEV 시험 접수번호) · 목록을 새로 불러오지 못했습니다. 내 접수 조회에서 다시 확인하세요.');}
 });
}
async function loadIntakes(){
 const stamp=viewRevision;
 const requests=await dev.myIntakes();
 stableView(stamp);
 const root=$('intake-list');root.replaceChildren();
 if(!requests.length)record(root,'본인 접수내역 없음');
 for(const x of requests)
  record(root,'접수 '+x.id+' · '+(x.submitted_at??'시각 미확인'),()=>{
   $('job-id').value=x.id;loadJob(x.id).catch(e=>status('workflow-message',humanError(e)));
  });
}
$('intake-form').addEventListener('submit',e=>{e.preventDefault();submitIntake();});
$('intake-retry').addEventListener('click',()=>submitIntake());
$('my-intakes').addEventListener('click',()=>guarded('my-intakes',loadIntakes));
$('worker-jobs').addEventListener('click',()=>guarded('worker-jobs',async()=>{
 const stamp=viewRevision;
 const jobs=await dev.workerJobs();
 stableView(stamp);
 const root=$('job-list');root.replaceChildren();
 if(!jobs.length)record(root,'승인된 기사에게 표시할 작업 없음');
 for(const x of jobs)
  record(root,'작업 '+x.id+' · '+(x.state??'')+' · v'+x.version,()=>{
   $('job-id').value=x.id;loadJob(x.id).catch(e=>status('workflow-message',humanError(e)));
  });
 status('workflow-message','기사 역할별 서버 작업목록 확인. 기사가 아닌 계정은 서버에서 접근을 거부할 수 있습니다.');
}));
$('job-read').addEventListener('click',()=>guarded('job-read',()=>loadJob()));
$('job-claim').addEventListener('click',()=>guarded('job-claim',()=>act('claim')));
$('quote-form').addEventListener('submit',e=>{
 e.preventDefault();const form=e.currentTarget;
 const d=new FormData(form);
 const amount=Number(d.get('amount')),duration=Number(d.get('duration'));
 if(!Number.isSafeInteger(amount)||amount<=0||amount>999999999999||
    !Number.isInteger(duration)||duration<1||duration>9999){
  status('workflow-message','금액 또는 작업시간을 확인하세요.');return;
 }
 guarded('quote-form',()=>act('submit_quote',{amount_krw:amount,duration_minutes:duration}));
});
$('quote-accept').addEventListener('click',()=>guarded('quote-accept',()=>{if(window.confirm('조회한 DEV 견적을 승인합니까?'))return act('accept_quote');}));
$('quote-reject').addEventListener('click',()=>guarded('quote-reject',async()=>{if(!account)throw Error('LOGIN_REQUIRED');if(!window.confirm('선택한 DEV 견적을 거절합니까?'))return;await act('reject_quote');}));
$('cancel-form').addEventListener('submit',e=>{e.preventDefault();const d=new FormData(e.currentTarget);guarded('cancel-form',async()=>{if(!account)throw Error('LOGIN_REQUIRED');const reason=String(d.get('reason')||'').trim();if(!reason||reason.length>500)throw Error('REASON_REQUIRED');if(!window.confirm('선택한 DEV 작업을 취소합니까? 실제 결제는 발생하지 않습니다.'))return;await act('cancel',{reason});});});
$('slot-form').addEventListener('submit',e=>{
 e.preventDefault();const form=e.currentTarget,d=new FormData(form);
 const start=new Date(String(d.get('start'))),end=new Date(String(d.get('end')));
 if(!Number.isFinite(start.valueOf())||!Number.isFinite(end.valueOf())||
  end<=start){
  status('workflow-message','방문 시작/종료 시간을 확인하세요.');return;
 }
 guarded('slot-form',()=>act('propose_slot',{start:start.toISOString(),end:end.toISOString()}));
});
$('slot-accept').addEventListener('click',()=>guarded('slot-accept',()=>{if(window.confirm('조회한 DEV 방문 일정을 확정합니까?'))return act('accept_slot');}));
$('official-price-read').addEventListener('click',()=>guarded('official-price-read',async()=>{
 const stamp=viewRevision;
 const p=await dev.price(trustedUUID());
 stableView(stamp);
 status('workflow-message',
  '공식단가 버전: '+(p.official_price_version??'미확정')+
  ' · 승인 여부: '+(p.official_price_release_verified?'승인됨':'미승인')+
  ' · 공식 수리단가: '+(p.official_repair_price_krw??'미확정')+
  ' · 이용료율 10% · 예약 캐시보류 '+(p.booking_cash_hold_allowed===true?'검증됨':'현재 미승인/미검증')+
  ' · 실제 PG 비활성');
}));
$('official-price-ack').addEventListener('click',()=>guarded('official-price-ack',async()=>{
 const stamp=viewRevision;
 const p=await dev.price(trustedUUID());
 stableView(stamp);
 if(!p.official_price_release_verified)throw Error('OFFICIAL_TARIFF_RELEASE_OR_ROUNDING_PENDING');
 if(!window.confirm('서버가 확정한 공식 수리단가 10% 가상 기사 이용료에 동의합니까? 실제 결제는 발생하지 않습니다.'))return;
 const result=await dev.acknowledgePrice(trustedUUID());
 stableView(stamp);
 status('workflow-message','공식단가 동의 기록 확인 · 가상 이용료 '+result.platform_fee_krw+'원 · 실제 결제 없음');
}));
function clearReportDraft(){const e=$('repair-complete-form').elements;for(const key of ['reportKey','paidAmount','paidAt','paidReference'])e[key].value='';e.paidMethod.value='TRANSFER';repairAttempt=null;paymentContext++;status('payment-report-message','현재 예약의 지급 신고를 작성하거나 기존 신고를 조회하세요.');}
async function listBookings(role,payment=false){
 const stamp=viewRevision;
 const list=await dev.bookings(role);
 stableView(stamp);
 const root=$(payment?'payment-booking-list':'booking-list');root.replaceChildren();
 if(!list.length)record(root,'해당 역할에서 조회되는 예약 없음');
 for(const x of list)
  record(root,role+' 예약 '+x.booking_id+' · '+(x.visit_status??'')+
   ' · '+(x.slot_start??'')+' ~ '+(x.slot_end??'')+' · 버전 '+(x.version??'미확인'),()=>{
   if(stamp!==viewRevision||!validId.test(x.booking_id)||!Number.isInteger(x.version))return;
   const repair=$('repair-complete-form');
   if(repair.elements.booking.value.trim()!==x.booking_id)clearReportDraft();
   for(const id of ['dev-evidence-form','repair-complete-form']){const f=$(id); f.elements.booking.value=x.booking_id;f.elements.version.value=String(x.version);}
   evidenceAttempt=null;photoAttempt=null;clearPhotoView();photoForm.elements.booking.value=x.booking_id;
   if(payment){repair.elements.operation.value='payment_report';$('direct-payment-fields').open=true;$('direct-payment-fields').querySelector('summary')?.focus();}
  });
 if(payment)status('payment-report-message',list.length?'내 예약을 선택하여 직접지급 신고를 작성하세요. 실제 송금은 실행하지 않습니다.':'현재 고객 계정으로 조회되는 예약이 없습니다.');
 else status('workflow-message',role+' 예약 목록 읽기 전용 조회 완료 · 실제 예약확정은 서버 결과로만 판단');
}
$('load-customer-bookings').addEventListener('click',()=>guarded('load-customer-bookings',()=>listBookings('customer')));
$('load-worker-bookings').addEventListener('click',()=>guarded('load-worker-bookings',()=>listBookings('worker')));
$('payment-read-bookings')?.addEventListener('click',()=>guarded('payment-read-bookings',()=>listBookings('customer',true)));
$('repair-complete-form').elements.booking.addEventListener('input',()=>{clearReportDraft();$('repair-complete-form').elements.version.value='';});
$('dev-evidence-form').addEventListener('submit',e=>{
 e.preventDefault();
 guarded('dev-evidence-form',async()=>{
  const stamp=viewRevision; if(!account)throw Error('LOGIN_REQUIRED');
  const f=e.currentTarget||$('dev-evidence-form');const d=new FormData(f);
  const id=String(d.get('booking')).trim(),v=Number(d.get('version')),op=String(d.get('operation')),ev=String(d.get('evidence')).trim();
  if(!validId.test(id)||!Number.isInteger(v)||v<0||v>2147483647)throw Error('INVALID_DEV_EVIDENCE');
  const reg=op==='BEFORE'||op==='AFTER';
  if(!reg&&(!['VERIFIED','REJECTED'].includes(op)||!validId.test(ev)))throw Error('INVALID_DEV_EVIDENCE');
  // Stable retry scoped to the authenticated view and exact payload.
  const sig=JSON.stringify([account,id,v,op,ev]);
  if(!evidenceAttempt||evidenceAttempt.sig!==sig)evidenceAttempt={sig,command:reg?
    client.prepareDevEvidenceRegister(id,v,op):client.prepareDevEvidenceReview(id,v,ev,op)};
  const result=await evidenceAttempt.command.submit();stableView(stamp);
  if(result.synthetic_only!==true||result.booking_id!==id||!validId.test(result.evidence_id)||
     !Number.isInteger(result.version)||result.version<=v)throw Error('WORKFLOW_API_FAILED');
  f.elements.version.value=String(result.version); f.elements.evidence.value=result.evidence_id;
  status('dev-evidence-message','서버 기록 확인 · 합성 증빙 '+result.evidence_id+' · 버전 '+result.version+(reg?' · 검토 대기':' · 검토 '+result.decision));
 });
});
$('virtual-cash-read').addEventListener('click',()=>guarded('virtual-cash-read',async()=>{
 const stamp=viewRevision;if(!account)throw Error('LOGIN_REQUIRED');
 const d=await client.myVirtualCash();stableView(stamp);const c=d?.worker_cash;
 if(d?.virtual_only!==true||c?.mode!=='DEV_VIRTUAL'||c.cash_sales_enabled!==false||c.real_pg_enabled!==false)throw Error('WORKFLOW_API_FAILED');
 if(c.configured!==true){$('virtual-cash-facts').replaceChildren();status('virtual-cash-message','이 기사 계정에 승인된 DEV 가상캐시가 설정되지 않았습니다.');return;}
 const money=n=>((typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)||(typeof n==='string'&&/^[0-9]{1,15}$/.test(n)))?String(n)+'원':'미확인';
 facts('virtual-cash-facts',[['가상 잔액',money(c.balance_krw)],['보류 금액',money(c.reserved_krw)],['사용 가능',money(c.spendable_krw)],['실결제','차단']]);
 status('virtual-cash-message','실제 DEV 서버의 기사 가상캐시 조회 완료');
}));
$('repair-complete-form').addEventListener('submit',e=>{
 e.preventDefault();const f=e.currentTarget;const d=new FormData(f);
 guarded('repair-complete-form',async()=>{
  const stamp=viewRevision;if(!account)throw Error('LOGIN_REQUIRED');
  const id=String(d.get('booking')).trim(),v=Number(d.get('version')),op=String(d.get('operation'));
  if(!validId.test(id)||!String(d.get('version')).trim()||!Number.isInteger(v)||v<0||v>2147483647)throw Error('INVALID_IDENTIFIER');
  let data={};
  if(['customer_confirm','labor_agree'].includes(op)){
   if(!window.confirm(op==='customer_confirm'?'해당 시험 예약의 수리 완료를 승인합니까? 기존 서버 정책에 따라 가상캐시만 정산됩니다.':'해당 시험 예약의 최종 수리비에 동의합니까? 실제 결제는 발생하지 않습니다.'))return;
   data={confirmed:true};
  }else if(op==='check'){
   const item=String(d.get('item')).trim();if(!item||item.length>120)throw Error('INVALID_REPAIR_COMMAND');
   data={item,passed:d.get('passed')!==null};
  }else if(op==='labor_offer'){
   const visit_krw=String(d.get('visit')),work_krw=String(d.get('work')),discount_krw=String(d.get('discount')),reference=String(d.get('reference')).trim();
   if(!/^[0-9]{1,12}$/.test(visit_krw)||!/^[1-9][0-9]{0,11}$/.test(work_krw)||!/^[0-9]{1,12}$/.test(discount_krw)||!reference||reference.length>250)throw Error('INVALID_REPAIR_COMMAND');
   data={visit_krw,work_krw,discount_krw,reference};
  }else if(op==='visit_exception'){
   const kind=String(d.get('exceptionKind')||''),reason=String(d.get('exceptionReason')||'').trim();
   if(!['ACCESS_FAILED','CUSTOMER_NO_SHOW','WORKER_UNAVAILABLE','SAFETY_STOPPED','CANCELLED'].includes(kind)||!reason||reason.length>500)throw Error('INVALID_REPAIR_COMMAND');
   if(!window.confirm('승인된 DEV 예약의 방문 예외 사유를 기록합니까?'))return;
   data={kind,reason};
  }else if(op==='payment_report'){
   const report_key=String(d.get('reportKey')||'').trim(),amount_krw=String(d.get('paidAmount')||'').trim(),method=String(d.get('paidMethod')||''),reference=String(d.get('paidReference')||'').trim(),date=new Date(String(d.get('paidAt')||''));
   if(!validId.test(report_key)||!/^(0|[1-9][0-9]{0,11})$/.test(amount_krw)||!['CASH','TRANSFER','OTHER','UNPAID'].includes(method)||(amount_krw==='0')!==(method==='UNPAID')||!reference||reference.length>250||!Number.isFinite(date.getTime()))throw Error('INVALID_PAYMENT_REPORT');
   if(!window.confirm('실제 송금·카드승인 없이 DEV 직접 결제 신고 기록만 남깁니다. 진행하시겠습니까?'))return;
   data={report_key,amount_krw,method,reference,occurred_at:date.toISOString()};
  }else if(!['depart','arrive','start','worker_done'].includes(op))throw Error('INVALID_REPAIR_COMMAND');
  const sig=JSON.stringify([account,id,v,op,data]);
  if(!repairAttempt||repairAttempt.sig!==sig)repairAttempt={sig,command:client.prepareRepairCommand(id,op,v,data)};
  const result=await repairAttempt.command.submit();stableView(stamp);
  if(f.elements.booking.value.trim()!==id)throw Error('WORK394_VIEW_CHANGED');
  if(result.accepted!==true||result.booking_id!==id||result.action!==op||!Number.isInteger(result.version)||result.version<=v)throw Error('WORKFLOW_API_FAILED');
  f.elements.version.value=String(result.version);
  status('repair-complete-message','서버 처리 확인 · '+result.visit_status+' / '+result.work_status+' · 버전 '+result.version+' · 실제 결제 없음');
 });
});
$('intake-submit').disabled=true;
health().catch(()=>status('health-message','DEV API 접속 상태 확인 불가'));
checkSignupReadiness();

// WORK404 real photo workflow. All files go through the existing private WORK11 server.
// Readiness never opens a synthetic or unconfigured scanner path.
// WORK485_BATCH_START
function planPhotoBatch(files,booking,phase,prior,newKey) {
 if(!Array.isArray(files)||files.length<1||files.length>3)throw Error('PHOTO_COUNT_INVALID');
 const entries=files.map(file=>{
  const ext=file?.name.split('.').pop().toLowerCase();
  if(!file||file.size<1||file.size>8*1024*1024||!({'image/jpeg':['jpg','jpeg'],'image/png':['png']}[file.type]?.includes(ext)))throw Error('INVALID_PHOTO_FILE');
  return {file,ext};
 });
 if(prior?.booking===booking&&prior.phase===phase&&prior.entries.length===entries.length&&entries.every((entry,i)=>entry.file===prior.entries[i].file))return prior;
 return {booking,phase,entries:entries.map(x=>({...x,key:newKey(),result:null}))};
}
async function runPhotoBatch(batch,ensureReady,send,progress) {
 if(batch.entries.every(x=>x.result))return batch.entries.map(x=>x.result);
 await ensureReady();
 for(let i=0;i<batch.entries.length;i++){
  const entry=batch.entries[i];
  if(!entry.result){entry.result=await send(entry);progress(batch.entries,i);}
 }
 return batch.entries.map(x=>x.result);
}
// WORK485_BATCH_END
const realPhotoEndpoint=WORK391_SUPABASE_ORIGIN+'/functions/v1/jsb-work404-photo';
let realPhotoReady=false,photoAttempt=null;
const photoForm=$('real-photo-form');
function clearPhotoView(){photoAttempt=null;photoForm.reset();$('real-photo-list').replaceChildren();$('real-photo-message').textContent='로그인 및 실제 검역 서비스 준비가 필요합니다.';}
function photoText(value){$('real-photo-message').textContent=value;}
async function checkPhotoService(){
 const r=await fetch(realPhotoEndpoint+'/readiness',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});
 const d=await r.json();
 // The existing DEV proxy independently verifies all scanner, storage and policy flags before returning ready:true.
 if(r.status!==200||d.ready!==true)throw Error('PHOTO_NOT_READY');
}
async function photoReadiness(){
 realPhotoReady=false;$('real-photo-fields').disabled=true;
 try{
  await checkPhotoService();
  realPhotoReady=true;$('real-photo-fields').disabled=false;
  status('real-photo-state','비공개 사진 검역 서비스 연결 확인 · 로그인 후 이용');
 }catch{status('real-photo-state','실제 사진 업로드 잠금 · 사진 파일 선택만 가능');}
}
function photoSelection(){
 const f=photoForm.elements.photo,count=f.files?.length??0;
 photoAttempt=null;
 if(count>3){
   f.value='';
   photoText('한 번에 최대 3장만 선택할 수 있습니다. 사진은 전송되지 않았습니다.');
 }else if(count)photoText(count+'장 선택됨 · 아직 전송되지 않았습니다.');
 else photoText('선택한 사진 없음');
}
photoForm.elements.photo.addEventListener('change',photoSelection);
$('real-photo-readiness').addEventListener('click',photoReadiness);
photoForm.addEventListener('submit',e=>{
 e.preventDefault();guarded('real-photo-form',async()=>{
  if(!realPhotoReady)throw Error('PHOTO_NOT_READY');if(!account)throw Error('LOGIN_REQUIRED');
  const stamp=viewRevision,d=new FormData(photoForm),booking=String(d.get('booking')||'').trim(),phase=String(d.get('phase')),op=String(d.get('action')),fileId=String(d.get('fileId')||'').trim();
  if(!validId.test(booking)||!['BEFORE','AFTER'].includes(phase)||!['upload','list','file','review-file','review'].includes(op))throw Error('INVALID_PHOTO_INPUT');
  if(['file','review-file','review'].includes(op)&&!validId.test(fileId))throw Error('INVALID_PHOTO_INPUT');
  const {data,error}=await supabase.auth.getSession();stableView(stamp);if(error||typeof data?.session?.access_token!=='string')throw Error('LOGIN_REQUIRED');
  let method='GET',body,headers={authorization:'Bearer '+data.session.access_token};
  const path='/photo/'+phase+'/'+booking+'/'+op+(['file','review-file','review'].includes(op)?'/'+fileId:'');
  if(op==='upload'){
   const files=Array.from(photoForm.elements.photo.files??[]);
   try{photoAttempt=planPhotoBatch(files,booking,phase,photoAttempt,()=>crypto.randomUUID());}
   catch(e){photoText(e.message==='PHOTO_COUNT_INVALID'?'한 번에 1~3장을 선택하세요.':'모든 사진은 JPEG 또는 PNG, 장당 8MB 이하여야 합니다.');return;}
   const batch=photoAttempt;
   const selectionStill=()=>{
    stableView(stamp);
    if(photoAttempt!==batch||!realPhotoReady||photoForm.elements.booking.value.trim()!==booking||photoForm.elements.phase.value!==phase||photoForm.elements.action.value!=='upload')throw Error('PHOTO_REQUEST_FAILED');
   };
   function renderProgress(entries){
    const done=entries.filter(p=>p.result);
    $('real-photo-list').replaceChildren();
    entries.forEach((p,i)=>{
     const li=document.createElement('li');
     const label={ACCEPTED:'검역 완료 · 독립 검토 대기',QUARANTINED:'격리됨 · 완료 증빙 미인정',REJECTED:'반려됨 · 완료 증빙 미인정',VALIDATING:'검역 진행 중',UPLOADED_PENDING:'검역 대기'};
     li.textContent=(i+1)+'번 사진 · '+(p.result?label[p.result.state]:'미전송');
     $('real-photo-list').append(li);
    });
    const last=done.at(-1);if(last)photoForm.elements.fileId.value=last.result.id;
    photoText(done.length+'/'+entries.length+'장 서버 결과 확인');
   }
   try{
    await runPhotoBatch(batch,async()=>{await checkPhotoService();selectionStill();},async entry=>{
     selectionStill();
     const u=await fetch(realPhotoEndpoint+path,{method:'POST',headers:{...headers,'content-type':entry.file.type,'x-file-extension':entry.ext,'idempotency-key':entry.key},body:entry.file,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(135000)});
     selectionStill();
     const j=await u.json().catch(()=>null);
     selectionStill();
     if(!u.ok)throw Error(u.status===503?'PHOTO_NOT_READY':'PHOTO_REQUEST_FAILED');
     if(!validId.test(j?.id||'')||!['ACCEPTED','QUARANTINED','REJECTED','VALIDATING','UPLOADED_PENDING'].includes(j.state))throw Error('PHOTO_REQUEST_FAILED');
     return j;
    },renderProgress);
    selectionStill();renderProgress(batch.entries);
   }catch(err){
    if(stamp!==viewRevision||photoAttempt!==batch)return;
    renderProgress(batch.entries);
    if(err.message==='PHOTO_NOT_READY'){
     realPhotoReady=false;$('real-photo-fields').disabled=true;
     status('real-photo-state','실제 사진 업로드 잠금 · 승인된 검역 서버 및 파일 정책 연결 필요');
     photoText(batch.entries.filter(x=>x.result).length+'/'+batch.entries.length+'장 결과 확인 · 검사 서버가 준비되지 않아 다음 사진은 보내지 않았습니다.');
    }else{
     photoText(batch.entries.filter(x=>x.result).length+'/'+batch.entries.length+'장 결과 확인 · 같은 파일 선택을 유지하고 다시 누르면 확인된 사진은 보내지 않습니다.');
    }
   }
   return;
  }else if(op==='review'){
   const decision=String(d.get('decision')),reference=String(d.get('reference')||'').trim();
   if(!['VERIFIED','REJECTED'].includes(decision)||!reference||reference.length>300)throw Error('INVALID_PHOTO_INPUT');
   if(!window.confirm('실제 사진 내용을 독립적으로 확인했고 검토 결과를 기록하시겠습니까?'))return;
   method='POST';body=JSON.stringify({decision,reference});headers['content-type']='application/json';
  }
  photoText('서버 확인 중');
  const r=await fetch(realPhotoEndpoint+path,{method,headers,...(body?{body}:{}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(135000)});
  stableView(stamp);if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'PHOTO_REQUEST_FAILED');}
  if(op==='file'||op==='review-file'){
   const b=await r.blob();stableView(stamp);if(!['image/jpeg','image/png'].includes(b.type)||b.size<1||b.size>8*1024*1024)throw Error('PHOTO_REQUEST_FAILED');
   const a=document.createElement('a'),href=URL.createObjectURL(b);a.href=href;a.download='evidence.'+(b.type==='image/png'?'png':'jpg');a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);photoText('권한 확인된 사진 파일 다운로드 완료');return;
  }
  const j=await r.json();stableView(stamp);
  if(op==='list'){
   if(!Array.isArray(j)||j.length>50)throw Error('PHOTO_REQUEST_FAILED');
   const list=$('real-photo-list');list.replaceChildren();for(const item of j){if(!validId.test(item.id||''))continue;const li=document.createElement('li');li.textContent=item.id+' · '+String(item.state||'');list.append(li);}
   photoText('서버의 사진 등록 목록 조회 완료');return;
  }
  if(j.file_id!==fileId||!['VERIFIED','REJECTED'].includes(j.decision))throw Error('PHOTO_REQUEST_FAILED');
  photoText('독립 검토 서버 기록: '+j.decision+' · '+j.file_id+' · 예약 상세 동기화 후 다음 단계 진행');
 });
});
photoReadiness();

$('payment-new-key').addEventListener('click',()=>{if(!account)return;const f=$('repair-complete-form');if(!f.elements.reportKey.value||window.confirm('신고 UUID를 새로 생성합니까? 양측은 동일한 신고 UUID를 사용해야 합니다.'))f.elements.reportKey.value=crypto.randomUUID();});
async function readPayment(role){
 const stamp=viewRevision,context=++paymentContext;if(!account)throw Error('LOGIN_REQUIRED');const id=$('repair-complete-form').elements.booking.value.trim();if(!validId.test(id))throw Error('INVALID_IDENTIFIER');
 let r;try{r=await client.bookingDetails(role,id);}catch(e){if(stamp!==viewRevision||context!==paymentContext||$('repair-complete-form').elements.booking.value.trim()!==id)return;throw e;}
 stableView(stamp);if(context!==paymentContext||$('repair-complete-form').elements.booking.value.trim()!==id)return;
 if(r?.booking?.booking_id!==id||!r.direct_payment)throw Error('WORKFLOW_API_FAILED');
 const p=r.direct_payment;status('payment-report-message','서버 신고 상태 '+p.status+' · 고객 신고 '+(p.customer_reported_krw??'없음')+'원 · 기사 신고 '+(p.worker_reported_krw??'없음')+'원 · '+(p.reported_amount_disputed?'불일치 검토 필요':'신고 기록 (실제 결제 아님)'));
 if(Number.isInteger(r.booking.version))$('repair-complete-form').elements.version.value=String(r.booking.version);
}
$('payment-read-customer').addEventListener('click',()=>guarded('payment-read-customer',()=>readPayment('customer')));
$('payment-read-worker').addEventListener('click',()=>guarded('payment-read-worker',()=>readPayment('worker')));

// WORK413 public DEV-only authenticated RPCs, no admin paths.
if(typeof createDevRpc==="function"){const rpc=createDevRpc({supabase,origin:WORK391_SUPABASE_ORIGIN,publishableKey:WORK391_PUBLISHABLE_KEY,getAccount:()=>account,getEpoch:()=>viewRevision});work418Rpc=rpc;for(const [id,mount] of [["aftercare-work413",mountAftercare],["technician-work413",mountTechnician],["company-work413",mountCompany]]){const root=$(id);if(root)work413Resets.push(mount({root,rpc,getAccount:()=>account}));}}

// WORK417 customer-only controls; existing server client remains authoritative.

if ($('customer-workflow-message')) {
 const p='customer-workflow-', node=s=>$(p+s), msg=s=>status(p+'message',s);
 const decisions={'accept-quote':'accept_quote','reject-quote':'reject_quote','accept-slot':'accept_slot'};
 const lists=['requests','quotes','proposals','reservations','recommendations'];
 let own=new Set(), shown=null, localEpoch=0, recEpoch=0, busy=false;
 const fmt=new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'});
 const when=s=>Number.isFinite(Date.parse(s))?fmt.format(new Date(s)):'미확인';
 const future=s=>Number.isFinite(Date.parse(s))&&Date.parse(s)>Date.now();
 const amount=q=>{const x=q?.amount_krw;if(typeof x!=='number'&&(typeof x!=='string'||!/^[1-9][0-9]{0,11}$/.test(x)))return null;const n=Number(x);return Number.isSafeInteger(n)&&n>0&&n<=999999999999?n:null;};
 const getQuote=d=>d?.quotes.find(q=>q.revision===d.job.quote_revision);
 const getProposal=d=>d?.proposals.find(q=>q.revision===d.job.proposal_revision);
 function available(op,d=shown){
  if(!account||!d||!own.has(d.job.id))return false;
  const q=getQuote(d),s=getProposal(d);
  if(op==='accept_slot')return d.job.state==='APPROVAL_PENDING_BOOKING'&&q?.status==='APPROVED'&&s?.status==='PROPOSED'&&future(s.expires_at)&&future(s.slot_start)&&Date.parse(s.slot_end)>Date.parse(s.slot_start);
  return d.job.state==='CUSTOMER_APPROVAL_PENDING'&&q?.status==='SENT'&&amount(q)!==null&&future(q.valid_until);
 }
 function buttons(){
  node('intakes').disabled=node('bookings').disabled=busy;
  for(const [id,op] of Object.entries(decisions))node(id).disabled=busy||!available(op);
 }
 function reset(){localEpoch++;busy=false;own=new Set();shown=null;for(const l of lists)node(l).replaceChildren();msg('DEV 시험 계정으로 로그인한 뒤 내 접수 또는 예약을 조회하세요.');buttons();}
 async function loadRecommendations(id){const seq=++recEpoch,user=account,root=node('recommendations');root.replaceChildren();if(!work418Rpc)return;try{const r=await work418Rpc('jsb_w418_recommendation',{p_action:'customer_list',p_org:null,p_job:id,p_membership:null});if(seq!==recEpoch||account!==user||shown?.job.id!==id)return;if(r?.assignment_changed!==false||!Array.isArray(r.recommendations))throw Error('SHAPE');record(root,'업체 추천은 참고 정보이며 기사 자율 선택·고객 최종 견적 승인을 바꾸지 않습니다.');for(const x of r.recommendations.slice(0,50))if(validId.test(x?.recommendation_id||'')&&typeof x.company_name==='string')record(root,'추천 업체 '+x.company_name.slice(0,100)+' · '+(x.worker_selected?'추천 기사가 작업 선택함':'기사 자율 선택 대기'));if(!r.recommendations.length)record(root,'현재 유효한 업체 추천이 없습니다.');}catch{if(seq===recEpoch&&account===user&&shown?.job.id===id)record(root,'업체 추천 조회 불가 · 기존 견적 및 예약은 그대로 이용 가능합니다.');}}
 function render(d){
  shown=d;void loadRecommendations(d.job.id);const q=getQuote(d),s=getProposal(d),b=d.booking;
  const qroot=node('quotes'),sroot=node('proposals');qroot.replaceChildren();sroot.replaceChildren();
  record(qroot,q?'견적 '+(amount(q)?.toLocaleString('ko-KR')??'미확인')+'원 · 예상 '+q.duration_minutes+'분 · '+q.status+' · 유효 '+when(q.valid_until)+' (한국시간)':'담당 기사가 제출한 견적이 아직 없습니다.');
  record(sroot,s?'방문 제안 '+when(s.slot_start)+' ~ '+when(s.slot_end)+' · '+s.status+' · 유효 '+when(s.expires_at)+' (한국시간)':'방문 일정 제안이 아직 없습니다.');
  if(b)record(sroot,'서버 예약 '+b.status+' · '+when(b.slot_start)+' ~ '+when(b.slot_end)+' (한국시간)');
 }
 async function run(work){
  if(busy)return;if(!account){msg('먼저 DEV 시험 계정으로 로그인하세요.');return;}
  const stamp=localEpoch,user=account;
  const current=()=>stamp===localEpoch&&account===user;
  busy=true;buttons();
  try{await work(current);}catch(e){if(current()){
   if(['STALE_VERSION','CUSTOMER_VIEW_STALE','WORKFLOW_STATE_NOT_READY','QUOTE_UNAVAILABLE','PROPOSAL_UNAVAILABLE'].includes(e?.message))shown=null;
   msg(humanError(e));
  }}finally{if(current()){busy=false;buttons();}}
 }
 function select(id){return run(async current=>{
  if(!own.has(id))return;
  shown=null;recEpoch++;node('quotes').replaceChildren();node('proposals').replaceChildren();node('recommendations').replaceChildren();
  const d=await dev.details(id);if(!current())return;
  render(d);msg('선택한 본인 접수의 최신 견적과 방문 제안을 확인했습니다.');
 });}
 node('intakes').addEventListener('click',()=>run(async current=>{
  const rows=await dev.myIntakes();if(!current())return;
  own=new Set(rows.map(x=>x.id));shown=null;
  for(const l of ['requests','quotes','proposals','recommendations'])node(l).replaceChildren();
  for(const x of rows)record(node('requests'),'접수 '+x.id+' · '+when(x.submitted_at),()=>select(x.id));
  msg(rows.length?'조회된 내 접수에서 선택을 누르세요.':'조회된 내 접수 내역이 없습니다.');
 }));
 node('bookings').addEventListener('click',()=>run(async current=>{
  const rows=await dev.bookings('customer');if(!current())return;
  const target=node('reservations');target.replaceChildren();
  for(const x of rows)record(target,'예약 '+x.booking_id+' · '+x.visit_status+' · '+when(x.slot_start)+' ~ '+when(x.slot_end)+' (한국시간)');
  msg(rows.length?'서버에서 내 예약을 조회했습니다.':'서버에서 조회된 내 예약이 없습니다.');
 }));
 for(const [id,op] of Object.entries(decisions))node(id).addEventListener('click',()=>run(async current=>{
  const d=shown;if(!available(op,d))return;
  const q=getQuote(d),s=getProposal(d);
  const what=op==='accept_slot'?'방문 '+when(s.slot_start)+' ~ '+when(s.slot_end)+' (한국시간) 예약을 확정':amount(q).toLocaleString('ko-KR')+'원 견적을 '+(op==='accept_quote'?'승인':'거절');
  if(!window.confirm(what+'하시겠습니까? DEV 시험이며 실제 결제는 발생하지 않습니다.'))return;
  await dev.command(d.job.id,op,{},d.job.version);if(!current())return;
  shown=null;
  try{const fresh=await dev.details(d.job.id);if(!current())return;render(fresh);msg(op==='accept_slot'&&fresh.booking?.status==='CONFIRMED'?'서버에서 DEV 방문예약 확정을 확인했습니다.':'서버 처리가 완료되었습니다. 최신 상태를 확인하세요.');}
  catch(e){if(current())msg('서버가 요청을 처리했습니다. 내 접수에서 최신 결과를 다시 조회하세요.');}
 }));
 work413Resets.push(reset);reset();
}

