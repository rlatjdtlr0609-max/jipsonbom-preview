// WORK409: read-only DEV readiness from the existing three server endpoints.
// No credentials/session, no business-data access, no mutations or production activation.
import {WORK391_SUPABASE_ORIGIN,WORK391_PUBLISHABLE_KEY} from './dev-app/work391/dev-public-config.mjs';
const ids=['auth','intake','quote','booking','photo','payment'];
const button=document.getElementById('dev-six-refresh');
const summary=document.getElementById('dev-six-summary');
const mark=(id,value)=>{const e=document.getElementById('dev-six-'+id);if(e)e.textContent=value;};
async function checkedGet(path,predicate,headers={}){
 try {
  const r=await fetch(WORK391_SUPABASE_ORIGIN+path,{method:'GET',headers:{accept:'application/json',...headers},mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(14000)});
  const d=await r.json();
  return {ok:r.status===200&&predicate(d),reachable:true};
 }catch{return {ok:false,reachable:false};}
}
async function refresh(){
 if(button.disabled)return;
 button.disabled=true;summary.textContent='개발 서버 3개 연결을 확인 중입니다.';
 for(const id of ids)mark(id,'확인 중');
 try{
  const [auth,workflow,photo]=await Promise.all([
   checkedGet('/auth/v1/settings',d=>d.disable_signup===false&&d.external?.email===true&&d.mailer_autoconfirm===false,{apikey:WORK391_PUBLISHABLE_KEY}),
   checkedGet('/functions/v1/jsb-dev-app-preview/api/health',d=>d.status==='ok'&&d.mode==='DEV_ONLY'&&d.production===false&&d.real_pg===false&&d.cash_sales===false),
   checkedGet('/functions/v1/jsb-work404-photo/readiness',d=>d.ready===true)
  ]);
  mark('auth',auth.ok?'인증 API 응답 · 이메일 수신 검증 남음':auth.reachable?'가입 설정 확인 필요':'인증 API 확인 불가');
  const flow=workflow.ok?'DEV API 응답 · 승인 시험계정 이용':workflow.reachable?'DEV 설정 확인 필요':'DEV API 확인 불가';
  for(const id of ['intake','quote','booking'])mark(id,flow);
  mark('photo',photo.ok?'검역 API 준비 · 로그인 및 권한 필요':photo.reachable?'업로드 잠금 · 검역/정책 연결 필요':'검역 API 확인 불가 · 잠금');
  mark('payment',workflow.ok?'DEV API 응답 · 실결제 비활성':workflow.reachable?'DEV 설정 확인 필요 · 실결제 비활성':'DEV API 확인 불가 · 실결제 비활성');
  const count=[auth,workflow,photo].filter(x=>x.ok).length;
  summary.textContent='현재 개발 서버 준비 응답 '+count+'/3 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+' 확인. 기능별 업무 성공 및 실제 운영 승인과는 별도입니다.';
 }finally{button.disabled=false;}
}
if(button&&summary){button.addEventListener('click',refresh);refresh();}
