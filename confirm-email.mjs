import {WORK391_SUPABASE_ORIGIN,WORK391_PUBLISHABLE_KEY} from './dev-app/work391/dev-public-config.mjs';
// WORK407: email confirmation callback only; no storage, analytics, redirect from user input, or browser session adoption.
const jwt=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export async function confirmEmailRedirect({location,history,transport=fetch,publishableKey=WORK391_PUBLISHABLE_KEY}={}){
 const p=new URLSearchParams(location.hash.startsWith('#')?location.hash.slice(1):location.hash);
 const query=new URLSearchParams(location.search);
 // Remove secrets before any network call; never persist or display the original URL.
 history.replaceState(null,'',location.pathname);
 if(p.has('error')||query.has('error'))return 'LINK_REJECTED';
 const token=p.get('access_token');
 if(p.get('type')!=='signup'||p.getAll('type').length!==1||p.getAll('access_token').length!==1||!token||token.length>4096||!jwt.test(token))return 'LINK_REQUIRED';
 if(typeof publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]{20,200}$/.test(publishableKey))return 'CHECK_FAILED';
 const headers={apikey:publishableKey,authorization:'Bearer '+token};
 const opts={headers,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)};
 try{
  const resp=await transport(WORK391_SUPABASE_ORIGIN+'/auth/v1/user',opts);const user=await resp.json().catch(()=>null);
  if(resp.status!==200||!uuid.test(user?.id||'')||!user.email_confirmed_at||!Number.isFinite(Date.parse(user.email_confirmed_at)))return 'CHECK_FAILED';
  // Revoke only this callback session; other sessions and existing test accounts remain intact.
  let revoked=false;try{const logout=await transport(WORK391_SUPABASE_ORIGIN+'/auth/v1/logout?scope=local',{...opts,signal:AbortSignal.timeout(12000),method:'POST'});revoked=logout.ok;}catch{}
  return revoked?'CONFIRMED':'CONFIRMED_REAUTH';
 }catch{return 'CHECK_FAILED';}
}
const labels={CONFIRMED:'서버에서 이메일 인증 완료를 확인했습니다. 로그인 화면에서 다시 로그인하세요.',CONFIRMED_REAUTH:'서버에서 이메일 인증은 확인했습니다. 인증 링크 세션 종료를 확인하지 못했습니다. 이 화면에는 세션을 저장하지 않으므로 로그인 화면에서 직접 로그인하세요.',LINK_REQUIRED:'회원가입 인증메일의 링크에서 방문해 주세요. 이 화면을 직접 열면 인증 완료로 처리되지 않습니다.',LINK_REJECTED:'인증 링크가 만료되었거나 유효하지 않습니다. 로그인 화면에서 가입 또는 인증 상태를 다시 확인하세요.',CHECK_FAILED:'서버에서 이메일 인증 완료를 확인하지 못했습니다. 로그인 화면에서 다시 확인하세요.'};
if(typeof document!=='undefined'&&typeof window!=='undefined')confirmEmailRedirect({location:window.location,history:window.history}).then(state=>{document.getElementById('confirmation-state').textContent=labels[state]||labels.CHECK_FAILED;}).catch(()=>{document.getElementById('confirmation-state').textContent=labels.CHECK_FAILED;});
