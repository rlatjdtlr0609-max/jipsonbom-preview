/* WORK319: client-only image re-encoding to remove EXIF/location metadata.
 * This is NOT a public/redacted or trusted server-ingestion image.
 * Content may still disclose faces, addresses, documents and location.
 * No network, credentials, remote storage, user data analytics or automatic upload.
 */
'use strict';
(()=>{
 if(document.body.dataset.rolePage!=='customer')return;
 const reception=document.getElementById('reception'),input=document.getElementById('preview-media');
 if(!reception||!input||document.getElementById('work319-photo-privacy'))return;
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const panel=make('section');panel.id='work319-photo-privacy';panel.className='panel space24 work319-privacy';
 panel.setAttribute('aria-labelledby','work319-title');
 const title=make('h3','사진 위치정보·EXIF 제거 사본 만들기');title.id='work319-title';
 const intro=make('p','접수 전 사진의 카메라·촬영 위치 메타데이터를 제거한 사본을 기기 안에서 만듭니다. 이 도구는 파일을 업로드하거나 실제 접수를 처리하지 않습니다.');intro.className='work319-intro';
 const warning=make('p','주의: 사진에 찍힌 얼굴·주소·문서·현관번호·배경 정보는 제거되지 않습니다. 사본도 기사게시판 공개용으로 승인된 이미지가 아니며, 실제 업로드 시 서버 검역이 필요합니다.');warning.className='work319-warning';
 const button=make('button','선택한 사진의 EXIF 제거 사본 만들기');button.type='button';button.className='btn small soft';
 button.id='work319-reencode';
 const result=make('output','사진을 선택한 후 버튼을 눌러주세요. JPEG·PNG만 지원합니다.');result.className='work319-result';result.id='work319-status';result.setAttribute('role','status');result.setAttribute('aria-live','polite');
 const link=make('a','위치정보 제거 사본 내려받기');link.id='work319-download';link.className='btn small primary';
 link.hidden=true;link.rel='noopener';link.setAttribute('aria-label','기기 안에서 만든 사진 사본 다운로드');
 panel.append(title,intro,warning,button,result,link);
 reception.insertAdjacentElement('afterend',panel);
 let generation=0,activeObject=null;
 const reset=()=>{
  generation++;button.disabled=false;
  if(activeObject){URL.revokeObjectURL(activeObject);activeObject=null;}
  link.removeAttribute('href');link.hidden=true;
 };
 input.addEventListener('change',()=>{reset();result.textContent='사진을 선택한 후 사본 만들기 버튼을 눌러주세요.';});
 window.addEventListener('pagehide',reset);
 const bytes=(blob)=>blob.arrayBuffer().then(x=>new Uint8Array(x));
 const signature=async file=>{
  const first=await bytes(file.slice(0,12));
  if(file.type==='image/png')return first.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>first[i]===b);
  if(file.type==='image/jpeg'){
   const last=await bytes(file.slice(-2));
   return first.length>=3&&first[0]===255&&first[1]===216&&first[2]===255&&last.length===2&&last[0]===255&&last[1]===217;
  }
  return false;
 };
 button.addEventListener('click',async()=>{
  const file=[...input.files].find(f=>f.type==='image/jpeg'||f.type==='image/png');
  reset();const attempt=generation;
  if(!file){result.textContent='JPEG·PNG 사진을 1장 선택하세요. 동영상은 변환하지 않습니다.';return;}
  if(file.size<32||file.size>16*1024*1024){result.textContent='사진은 16MB 이하의 정상 이미지여야 합니다.';return;}
  button.disabled=true;result.textContent='기기 안에서 이미지 디코딩·재인코딩 중… 서버로 전송하지 않습니다.';
  let bitmap;
  try{
   if(!await signature(file))throw Error('SIGNATURE_INVALID');
   bitmap=await createImageBitmap(file);
   if(attempt!==generation)return;
   const w=bitmap.width,h=bitmap.height;
   if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w>6000||h>6000||w*h>24000000)throw Error('IMAGE_DIMENSIONS_UNSUPPORTED');
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d',{alpha:false});
   if(!ctx)throw Error('CANVAS_UNAVAILABLE');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
   ctx.drawImage(bitmap,0,0,w,h);
   const outputType=file.type==='image/png'?'image/png':'image/jpeg';
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('ENCODE_FAILED')),outputType,0.9));
   canvas.width=0;canvas.height=0;
   if(attempt!==generation)return;
   if(blob.size===0||blob.size>50*1024*1024)throw Error('OUTPUT_SIZE_INVALID');
   activeObject=URL.createObjectURL(blob);
   const stem=file.name.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9가-힣_-]/g,'_').slice(0,64)||'photo';
   link.href=activeObject;link.download=stem+'_EXIF_removed.'+(outputType==='image/png'?'png':'jpg');
   link.hidden=false;
   result.textContent='사본 준비 완료 · '+w+'×'+h+'px · EXIF 위치정보가 포함되지 않도록 재인코딩했습니다. 서버에 전송하지 않았습니다. 사진 내용의 개인정보는 별도 확인하세요.';
  }catch{
   if(attempt===generation)result.textContent='이미지 내용 검증 또는 변환에 실패했습니다. 파일을 서버로 전송하지 않았습니다.';
  }finally{
   bitmap?.close?.();
   if(attempt===generation)button.disabled=false;
  }
 });
})();