(() => {
'use strict';
// The browser key is Supabase's publishable key; no privileged key is present.
const SERVER='https://krcfrvwiasbgttdprptd.supabase.co', PUB='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const route=Object.freeze({login:'/auth/v1/token?grant_type=password',matrix:'/rest/v1/rpc/jsb_operations_matrix',logout:'/auth/v1/logout?scope=local'});
const g=id=>document.getElementById(id);
let token=null,deadline=0,serial=0,timer=null;
const note=t=>{g('notice').textContent=t;};
const element=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
function clear(message=''){
 ++serial; clearTimeout(timer); token=null;deadline=0;
 g('workspace').hidden=true;g('signin').hidden=false;
 for(const id of ['counts','priorities','states'])g(id).replaceChildren();
 g('password').value='';g('enter').disabled=false;note(message);
}
async function post(path, body, auth){
 if(!Object.values(route).includes(path))throw Error('ACCESS');
 const headers={'apikey':PUB,'Content-Type':'application/json'};
 if(auth)headers.Authorization='Bearer '+auth;
 const res=await fetch(SERVER+path,{method:'POST',headers,body:JSON.stringify(body),
  redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('ACCESS');
 if(path===route.logout)return null;
 const value=await res.json();
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('ACCESS');
 return value;
}
function card(label,n){
 const c=document.createElement('div');c.className='metric';
 c.append(element('span',label),element('b',Number.isSafeInteger(n)&&n>=0?n+'건':'조회 불가'));return c;
}
function result(m){
 if(m.active!==true||m.scoped!==false)throw Error('ACCESS');
 g('counts').replaceChildren(card('심사 대기 기사',m.pending),card('확정 예약',m.bookings),card('작업 완료 확인',m.completions));
 const priority=[];
 if(Number.isSafeInteger(m.pending)&&m.pending>0)priority.push('심사 대기 기사 '+m.pending+'건을 기존 관제에서 확인하세요.');
 if(m.textOnline===false)priority.push('비회원 글 접수가 꺼져 있습니다. 기존 관제에서 운영 상태를 확인하세요.');
 if(m.guestScanner===false)priority.push('사진 검사 상태를 기존 관제에서 확인하세요.');
 if(!priority.length)priority.push('현재 집계에서 표시할 우선 확인 항목이 없습니다.');
 g('priorities').replaceChildren(...priority.map(x=>element('li',x)));
 const checks=[['textOnline','비회원 글 접수','열림','닫힘'],['guestPhoto','비회원 사진 접수','일부 조건에서 가능','미공개'],['memberPhoto','회원 사진 접수','설정 확인됨','미공개'],['memberIntent','회원 문의의 수리 전환','설정 확인됨','미공개']];
 g('states').replaceChildren(...checks.map(([k,label,on,off])=>element('li',label+' · '+(m[k]===true?on:m[k]===false?off:'조회 불가'))));
}
async function loadSummary(key,t){
 if(!t||Date.now()>=deadline)throw Error('ACCESS');
 const m=await post(route.matrix,{},t);
 if(key!==serial||t!==token||Date.now()>=deadline)return;
 result(m);g('signin').hidden=true;g('workspace').hidden=false;note('운영 서버에서 집계를 확인했습니다.');
}
g('login').addEventListener('submit',async e=>{
 e.preventDefault();
 const key=++serial;
 g('enter').disabled=true;note('로그인과 관제 권한을 확인하는 중입니다.');
 const body={email:g('email').value.trim(),password:g('password').value};g('password').value='';
 try{
  const work=post(route.login,body);body.password='';
  const s=await work;
  if(key!==serial)return;
  if(typeof s.access_token!=='string'||s.access_token.length<30||s.access_token.length>8192||s.token_type?.toLowerCase()!=='bearer')throw Error('ACCESS');
  token=s.access_token;
  const seconds=Number.isSafeInteger(s.expires_in)&&s.expires_in>0?Math.min(s.expires_in,480):480;
  deadline=Date.now()+seconds*1000;
  clearTimeout(timer);timer=setTimeout(()=>clear('보안을 위해 요약 화면을 닫았습니다. 다시 로그인해 주세요.'),seconds*1000);
  await loadSummary(key,token);
  if(key===serial&&!g('workspace').hidden)g('summary-title').focus({preventScroll:true});
 }catch{
  if(key===serial)clear('로그인 또는 운영 권한을 확인하지 못했습니다. 기존 운영 관제에서 관리자 인증을 확인해 주세요.');
 }finally{if(key===serial)g('enter').disabled=false;}
});
g('reload-summary').addEventListener('click',async ()=>{
 const key=serial,t=token;g('reload-summary').disabled=true;
 try{await loadSummary(key,t);}catch{if(key===serial)clear('운영 집계를 불러오지 못했습니다. 다시 로그인해 주세요.');}
 finally{g('reload-summary').disabled=false;}
});
g('leave').addEventListener('click',()=>{
 const t=token;clear('이 화면에서 로그아웃했습니다.');
 if(t)void post(route.logout,{},t).catch(()=>{});
});
window.addEventListener('pagehide',()=>clear());
})();