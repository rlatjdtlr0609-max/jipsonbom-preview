/* DEV ONLY: reuse the existing WORK01 member/guest HTTP APIs from the unchanged home form.
   Loaded only by the localhost dev server after an explicit ?jsb_dev=1 opt-in.
   Never stores sessions, guest tokens, names, telephone numbers, or intake payloads. */
(()=>{
 'use strict';
 if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||
    new URLSearchParams(location.search).get('jsb_dev')!=='1')return;
 const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 const hex64=/^[a-f0-9]{64}$/;
 const form=document.getElementById('requestForm');
 const receipt=document.getElementById('preview-receipt');
 const file=document.getElementById('preview-media');
 if(!form||!receipt||!file)return;
 let session=null,issued=null,inFlight=false,lastPayload='',retryKey=null;
 const element=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 const field=(name,label,type='text',value='')=>{
  const wrap=element('div');wrap.className='field';
  const lbl=element('label',label),input=element('input');
  input.name=name;input.type=type;input.value=value;
  input.autocomplete='off';input.required=true;lbl.append(input);wrap.append(lbl);return {wrap,input};
 };
 const lead=form.querySelector('[type="submit"]')?.closest('.field');
 if(!lead)return;
 const name=field('devName','합성 고객 이름 (QA-로 시작)','text','QA-집손봄');
 const phone=field('devPhone','합성 연락처 (01000000000만 허용)','tel','01000000000');
 const terms=field('devTerms','개발용 약관 확인 (실제 서비스 동의 아님)','checkbox');
 const privacy=field('devPrivacy','합성 정보 수집·이용 개발 시험 동의','checkbox');
 const contact=field('devContact','합성 연락처임을 확인했습니다','checkbox');
 for(const item of [name,phone,terms,privacy,contact])lead.before(item.wrap);
 const title=form.elements.title,note=form.elements.note,address=form.elements.address;
 for(const el of [title,note,address]){el.readOnly=false;el.value='';}
 title.placeholder='QA-합성 수리 제목';note.placeholder='QA-합성 증상 설명';
 address.placeholder='QA-합성 지역';address.maxLength=300;
 form.querySelector('[type="submit"]').textContent='개발 DB 합성 접수 (로컬 전용)';
 const heading=form.closest('#reception')?.querySelector('h3');
 if(heading)heading.textContent='고객 접수 · 개발용 합성 API 연동';
 const warning=form.previousElementSibling;
 if(warning)warning.textContent='127.0.0.1 로컬 개발 전용입니다. 실제 개인정보·고객사진을 입력하지 마세요. 기존 WORK01 API만 호출합니다.';
 const auth=element('section');auth.id='jsb-dev-auth';
 const authHeading=element('h4','개발회원 로그인 · 합성 계정 전용');
 const login=element('form');login.id='jsb-dev-login';login.autocomplete='off';
 const email=field('loginEmail','개발 계정 이메일','email');
 const password=field('loginPassword','비밀번호','password');
 login.append(email.wrap,password.wrap);
 const loginButton=element('button','개발 계정 로그인');loginButton.type='submit';loginButton.className='btn soft';login.append(loginButton);
 const logoutButton=element('button','로그아웃');logoutButton.type='button';logoutButton.className='btn soft';logoutButton.hidden=true;
 auth.append(authHeading,login,logoutButton);
 form.before(auth);
 const lookup=element('button','현재 접수 상태 조회');
 lookup.type='button';lookup.className='btn soft';lookup.id='jsb-dev-status';lookup.hidden=true;
 receipt.after(lookup);
 const state=element('p','인증·접수 정보는 브라우저 메모리에서만 유지합니다.');
 state.id='jsb-dev-state';state.setAttribute('role','status');auth.append(state);
 const mode=()=>form.elements.account.selectedIndex===1?'member':'guest';
 function setMessage(value,error=false){receipt.textContent=value;receipt.dataset.error=error?'true':'false';}
 function changeMode(){auth.hidden=mode()!=='member';issued=null;lookup.hidden=true;retryKey=null;lastPayload='';setMessage('');}
 form.elements.account.addEventListener('change',changeMode);changeMode();
 async function api(path,body,access,idem){
  const headers={...(body===undefined?{}:{'content-type':'application/json'}),
   ...(access?{authorization:'Bearer '+access}:{}),...(idem?{'idempotency-key':idem}:{})};
  const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch(path,{method:body===undefined?'GET':'POST',
    headers,body:body===undefined?undefined:JSON.stringify(body),
    cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   const data=await response.json().catch(()=>null);
   if(!response.ok)throw Error('API_HTTP_'+response.status);
   return data;
  }finally{clearTimeout(deadline);}
 }
 async function logOut(){
  const previous=session;session=null;issued=null;lookup.hidden=true;
  state.textContent='로그아웃되었습니다. 합성 세션·접수 권한을 브라우저에서 해제했습니다.';
  login.hidden=false;logoutButton.hidden=true;password.input.value='';
  if(previous?.access_token)await api('/api/auth/logout',{},previous.access_token).catch(()=>{});
 }
 logoutButton.addEventListener('click',()=>{void logOut();});
 login.addEventListener('submit',event=>{
  event.preventDefault();if(inFlight)return;
  void (async()=>{
   inFlight=true;loginButton.disabled=true;
   try{
    const candidate=await api('/api/auth/login',{email:email.input.value.trim(),password:password.input.value});
    if(typeof candidate?.access_token!=='string'||!UUID.test(candidate?.user?.id??''))throw Error('AUTH_INVALID');
    const me=await api('/api/auth/user',undefined,candidate.access_token);
    if(me?.id!==candidate.user.id)throw Error('AUTH_MISMATCH');
    session={access_token:candidate.access_token,user_id:me.id};
    state.textContent='인증된 개발용 회원 세션입니다. 실제 개인정보 대신 합성 자료만 사용하세요.';
    password.input.value='';login.hidden=true;logoutButton.hidden=false;
   }catch{session=null;state.textContent='로그인 또는 본인 확인에 실패했습니다.';}
   finally{inFlight=false;loginButton.disabled=false;}
  })();
 });
 function payload(){
  if(file.files.length)throw Error('사진·영상은 WORK11 검역 서버 연결 전까지 전송할 수 없습니다.');
  const v={
   name:name.input.value.trim(),phone:phone.input.value.replace(/[-\s]/g,''),
   category:form.elements.category.value,
   description:(title.value.trim()+'\n'+note.value.trim()+'\n희망방문: '+form.elements.visitPreference.value),
   address:address.value.trim(),
   terms:terms.input.checked,privacy:privacy.input.checked,
   contactConfirmed:contact.input.checked,policyVersion:'work01-dev-v1'
  };
  if(!/^QA-[^\r\n]{1,76}$/.test(v.name) || v.phone!=='01000000000'||
     !/^QA-/.test(title.value.trim()) || !/^QA-/.test(note.value.trim()) ||
     !/^QA-/.test(v.address) || v.description.length>2000||
     !v.terms||!v.privacy||!v.contactConfirmed)
   throw Error('합성 이름·제목·설명·지역(QA-)·연락처·개발 동의를 확인하세요.');
  return v;
 }
 document.addEventListener('submit',event=>{
  if(event.target!==form)return;
  event.preventDefault();event.stopImmediatePropagation(); // block old demo submit listener
  if(inFlight)return;
  void (async()=>{
   inFlight=true;const button=form.querySelector('[type="submit"]');button.disabled=true;
   try{
    if(mode()==='member'&&!session)throw Error('개발 계정에 먼저 로그인하세요.');
    const data=payload(),serialized=JSON.stringify({mode:mode(),data});
    if(serialized!==lastPayload){retryKey=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');lastPayload=serialized;}
    const guest=mode()==='guest';
    const result=await api(guest?'/api/guest/requests':'/api/member/requests',
      data,guest?null:session.access_token,retryKey);
    if(!UUID.test(result?.id??'')||(guest&&!hex64.test(result?.token??'')))throw Error('API_RECEIPT_INVALID');
    issued={id:result.id,token:guest?result.token:null,mode:mode(),owner:session?.user_id??null};
    lookup.hidden=false;setMessage('개발용 합성 접수가 저장되었습니다. 접수번호: '+result.id);
   }catch(error){setMessage(error.message.startsWith('API_HTTP_')?
    '개발 접수 서버가 요청을 거부했습니다 ('+error.message.slice(9)+').':
    error.message,true);}
   finally{inFlight=false;button.disabled=false;}
  })();
 },true);
 lookup.addEventListener('click',()=>{
  if(inFlight||!issued)return;
  void (async()=>{
   inFlight=true;lookup.disabled=true;
   try{
    if(issued.mode==='member'&&session?.user_id!==issued.owner)throw Error('계정이 변경돼 조회할 수 없습니다.');
    const result=issued.mode==='member'
     ?await api('/api/member/requests/'+issued.id,undefined,session?.access_token)
     :await api('/api/guest/status',{id:issued.id,token:issued.token});
    if(result?.id!==issued.id)throw Error('INVALID_STATUS_RESPONSE');
    setMessage('접수번호: '+issued.id+' · 확인된 상태: '+String(result.status??'확인 필요'));
   }catch{setMessage('접수별 조회권한 또는 서버 상태를 확인하지 못했습니다.',true);}
   finally{inFlight=false;lookup.disabled=false;}
  })();
 });
 window.addEventListener('pagehide',()=>{session=null;issued=null;retryKey=null;lastPayload='';});
})();
