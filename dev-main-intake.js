/* DEV ONLY: reuse the existing WORK01 member/guest HTTP APIs from the unchanged home form.
   Loaded only by the localhost dev server after an explicit ?jsb_dev=1 opt-in.
   Never persists session/grant/photo content or intake payloads in browser storage. */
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
 const fileRetryKeys=new Map(),acceptedFiles=new Set();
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
 const syntheticPhoto=field('devSyntheticMedia','선택한 사진은 실고객 사진이 아닌 합성 QA 파일임을 확인','checkbox');
 syntheticPhoto.input.required=false; // required only when photos are selected, checked by selectedPhotos()
 const photoWarning=element('p','WORK11 서버검역과 비공개 저장에 통과해야 접수 사진 연결 완료로 표시합니다. 사진 최대 5장, 각 10MB 미만 (JPG/PNG).');
 photoWarning.className='hint';lead.before(syntheticPhoto.wrap,photoWarning);
 file.accept='image/jpeg,image/png';file.multiple=true;
 const title=form.elements.title,note=form.elements.note,address=form.elements.address;
 for(const el of [title,note,address]){el.readOnly=false;el.value='';}
 title.placeholder='QA-합성 수리 제목';note.placeholder='QA-합성 증상 설명';
 address.placeholder='QA-합성 지역';address.maxLength=300;
 form.querySelector('[type="submit"]').textContent='개발 DB 합성 접수 (로컬 전용)';
 const heading=form.closest('#reception')?.querySelector('h3');
 if(heading)heading.textContent='고객 접수 · 개발용 합성 API 연동';
 const warning=form.previousElementSibling;
 if(warning)warning.textContent='127.0.0.1 합성자료 개발 전용입니다. WORK01 접수 및 기존 WORK11 검역·비공개 저장 기능을 재사용합니다. 실제 고객정보나 실사진은 입력하지 마세요.';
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
 function changeMode(){auth.hidden=mode()!=='member';issued=null;lookup.hidden=true;retryKey=null;lastPayload='';fileRetryKeys.clear();acceptedFiles.clear();setMessage('');}
 form.elements.account.addEventListener('change',changeMode);changeMode();
 async function api(path,body,access,idem,guestGrant){
  const headers={...(body===undefined?{}:{'content-type':'application/json'}),
   ...(access?{authorization:'Bearer '+access}:{}),...(idem?{'idempotency-key':idem}:{}),
   ...(guestGrant?{'x-guest-grant':guestGrant}:{})};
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
  retryKey=null;lastPayload='';fileRetryKeys.clear();acceptedFiles.clear();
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
 function selectedPhotos(){
  const items=[...file.files];
  if(items.length>5)throw Error('WORK11 사진은 최대 5장까지 허용합니다.');
  if(items.length&&!syntheticPhoto.input.checked)
   throw Error('WORK11 검역에는 실제 시공사진이 아닌 합성 QA 사진 확인이 필요합니다.');
  for(const image of items){
   const ext=image.name.split('.').pop()?.toLowerCase();
   if(!((image.type==='image/jpeg'&&['jpg','jpeg'].includes(ext))||
        (image.type==='image/png'&&ext==='png'))||
      !image.size||image.size>10*1024*1024)
    throw Error('WORK11 사진은 JPG/PNG, 각 10MB 이하의 합성 파일만 선택하세요.');
  }
  return items;
 }
 async function mediaFingerprint(items){
  // Hash actual bytes, not just names/timestamps: replacing a same-sized file
  // must never inherit a previous file's ACCEPTED proof or retry key.
  const entries=await Promise.all(items.map(async image=>{
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    await image.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
   return [image.name,image.size,image.type,image.lastModified,sha];
  }));
  return JSON.stringify(entries);
 }
 function payload(){
  const items=selectedPhotos();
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
  if(items.length)v.work11={photos:items.length,videos:0};
  return v;
 }
 async function uploadPhoto(image,index,active,fileIdentity){
  const extension=image.name.split('.').pop().toLowerCase();
  const fingerprint=JSON.stringify([index,...fileIdentity]);
  if(acceptedFiles.has(fingerprint))return;
  let key=fileRetryKeys.get(fingerprint);
  if(!key){key=crypto.randomUUID();fileRetryKeys.set(fingerprint,key);}
  const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),120000);
  try{
   const response=await fetch('/api/work11/upload/INTAKE/'+active.id,{
    method:'POST',body:image,headers:{
     'content-type':image.type,'x-file-extension':extension,'idempotency-key':key,
     ...(active.mode==='guest'?{'x-guest-grant':active.token}
      :{authorization:'Bearer '+session.access_token})
    },credentials:'omit',cache:'no-store',redirect:'error',
    referrerPolicy:'no-referrer',signal:controller.signal
   });
   const row=await response.json().catch(()=>null);
   if(!response.ok)throw Error('파일 서버가 요청을 거부했습니다 ('+response.status+').');
   if(row?.state!=='ACCEPTED'||!UUID.test(row?.id??''))
    throw Error('사진 검역 통과를 확인하지 못했습니다 ('+
     (['QUARANTINED','REJECTED'].includes(row?.state)?row.state:'상태 미확인')+').');
   acceptedFiles.add(fingerprint);
  }finally{clearTimeout(deadline);}
 }
 async function verifyMedia(active){
  const state=await api('/api/work11/action/INTAKE/'+active.id,
   {action:'intake_state',data:{}},
   active.mode==='member'?session?.access_token:null,undefined,
   active.mode==='guest'?active.token:null);
  if(state?.media_state!=='READY')
   throw Error('미디어 검역 연결이 아직 완료되지 않았습니다 ('+
    String(state?.media_state??'확인 불가')+').');
  return state;
 }
 document.addEventListener('submit',event=>{
  if(event.target!==form)return;
  event.preventDefault();event.stopImmediatePropagation(); // block old demo submit listener
  if(inFlight)return;
  void (async()=>{
   inFlight=true;const button=form.querySelector('[type="submit"]');button.disabled=true;
   try{
    if(mode()==='member'&&!session)throw Error('개발 계정에 먼저 로그인하세요.');
    const photos=selectedPhotos();
    const data=payload(),fingerprint=await mediaFingerprint(photos);
    const currentMode=mode();
    const serialized=JSON.stringify({mode:currentMode,data,photos:fingerprint});
    if(issued&&serialized!==lastPayload)
     throw Error('이미 저장된 접수 정보가 변경되었습니다. 새 접수는 화면을 새로 열어 진행하세요.');
    if(serialized!==lastPayload){
     retryKey=Array.from(crypto.getRandomValues(new Uint8Array(32)),
      v=>v.toString(16).padStart(2,'0')).join('');
     lastPayload=serialized;fileRetryKeys.clear();acceptedFiles.clear();
    }
    const guest=currentMode==='guest';
    if(!issued){
     const result=await api(guest?'/api/guest/requests':'/api/member/requests',
      data,guest?null:session.access_token,retryKey);
     if(!UUID.test(result?.id??'')||(guest&&!hex64.test(result?.token??'')))
      throw Error('API_RECEIPT_INVALID');
     issued={id:result.id,token:guest?result.token:null,mode:currentMode,
      owner:session?.user_id??null};
    }
    lookup.hidden=false;
    if(!photos.length){
     setMessage('개발용 합성 접수가 저장되었습니다. 접수번호: '+issued.id);
    }else{
     setMessage('기본 접수 저장됨: '+issued.id+' · 사진 WORK11 검역 진행 중');
     try{
      for(let i=0;i<photos.length;i++)await uploadPhoto(photos[i],i,issued,JSON.parse(fingerprint)[i]);
      const media=await verifyMedia(issued);
      setMessage('개발용 합성 접수 및 사진 '+photos.length+
       '장 WORK11 검역·비공개 연결 완료. 접수번호: '+issued.id+
       (media.address_state==='NEEDS_NORMALIZATION'?' · 주소 검토 대기':''));
     }catch(error){
      setMessage('기본 접수 저장됨: '+issued.id+
       ' · 사진 WORK11 검역·비공개 연결 미완료. 같은 파일로 재시도하세요. '+error.message,true);
     }
    }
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
 window.addEventListener('pagehide',()=>{session=null;issued=null;retryKey=null;lastPayload='';
  fileRetryKeys.clear();acceptedFiles.clear();});
})();
