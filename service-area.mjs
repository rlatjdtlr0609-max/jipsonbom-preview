import {buildAddressIndex,findAddresses} from './address-index.mjs';
const BASE='https://jipsonbom-staging.pages.dev/guest-intake';
const PILOT='4121065500';
const SERVICE_STATUS='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/jsb_service_area_status_v883';
const PRICE='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/jsb_first_sink_pilot_price';
const KEY='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const EXPECTED_FILES=['11','12','26','27','28','30','31','36','41','43','44','47','48','50','51','52'].map(x=>'service-area-geo-'+x+'.b64');
const CATALOG='./address-regions-20261111.json';
const MANIFEST='./service-area-boundaries-20261001.json';
const money=new Intl.NumberFormat('ko-KR');
async function request(url,options,timeout,format='json'){
 const controller=typeof AbortSignal.timeout==='function'?null:new AbortController();
 const timer=controller?setTimeout(()=>controller.abort(),timeout):null;
 try{
  const res=await fetch(url,{...options,signal:controller?controller.signal:AbortSignal.timeout(timeout)});
  if(!res.ok)throw Error('request');
  return await res[format]();
 }finally{if(timer!==null)clearTimeout(timer);}
}
const get=(url,timeout=12000,format='json')=>request(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'force-cache'},timeout,format);
const validCode=x=>typeof x==='string'&&/^[0-9]{10}$/.test(x);
const HEX=/^[0-9a-f]{64}$/;
let addressesPromise,boundariesPromise;
function addresses(){return addressesPromise??=(async()=>{try{return buildAddressIndex(await get(CATALOG));}catch(e){addressesPromise=null;throw e;}})();}
function readRing(enc){
 if(!Array.isArray(enc)||enc.length<8||enc.length%2||enc.length>200000||!enc.every(Number.isSafeInteger))throw Error('ring');
 let x=enc[0],y=enc[1],x0=x,y0=y,r=[x,y],minx=x,maxx=x,miny=y,maxy=y;
 for(let i=2;i<enc.length;i+=2){x+=enc[i];y+=enc[i+1];if(x<12000000||x>14000000||y<3000000||y>4200000)throw Error('coord');r.push(x,y);minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);}
 if(x!==x0||y!==y0)throw Error('nonclosed');
 return {r,bbox:[minx,miny,maxx,maxy]};
}
export function decodeBoundaryRows(raw){
 if(!Array.isArray(raw)||raw.length>3631)throw Error('rows');
 return raw.map(row=>{
  if(!Array.isArray(row)||row.length!==2||!validCode(row[0])||!Array.isArray(row[1])||row[1].length===0||row[1].length>1000)throw Error('feature');
  return {id:row[0],polys:row[1].map(poly=>{if(!Array.isArray(poly)||!poly.length||poly.length>1000)throw Error('poly');return poly.map(readRing);})};
 });
}
async function readChunk(file){
 const s=(await get('./'+file.file,20000,'text')).trim();
 if(s.length!==file.bytes||s.length>250000||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('length');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==file.sha256)throw Error('hash');
 const zipped=Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));const rows=await new Response(stream).json();
 if(rows?.length!==file.rows)throw Error('row count');
 return decodeBoundaryRows(rows);
}
function boundaryData(){
 return boundariesPromise??=(async()=>{try{
  if(typeof DecompressionStream!=='function'||!crypto?.subtle)throw Error('unsupported');
  const m=await get(MANIFEST);
  if(m.version!=='20261001'||m.catalog_version!=='MOIS-20261111'||m.approximation_margin_m!==60||!Array.isArray(m.files)||m.files.length!==EXPECTED_FILES.length||!m.files.every((f,i)=>f.file===EXPECTED_FILES[i]&&HEX.test(f.sha256)&&Number.isInteger(f.bytes)&&f.bytes>0&&f.bytes<=250000&&Number.isInteger(f.rows)&&f.rows>0))throw Error('manifest');
  // All chunks are requested independently of the GPS coordinates. No region or GPS is encoded into a URL.
  let features=[];
  for(let i=0;i<m.files.length;i+=4){const lists=await Promise.all(m.files.slice(i,i+4).map(readChunk));features.push(...lists.flat());}
  if(features.length!==3558||new Set(features.map(f=>f.id)).size!==features.length||!features.some(f=>f.id===PILOT))throw Error('data count');
  return features;
 }catch(e){boundariesPromise=null;throw e;}})();
}
function contains(r,x,y){
 const [minx,miny,maxx,maxy]=r.bbox;if(x<minx||x>maxx||y<miny||y>maxy)return false;
 const a=r.r;let inside=false;
 for(let n=2;n<a.length;n+=2){const ax=a[n-2],ay=a[n-1],bx=a[n],by=a[n+1];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;}
 return inside;
}
function edgeDistance(r,x,y,kx,ky,limit){
 const [minx,miny,maxx,maxy]=r.bbox;
 if(x<minx-limit/kx||x>maxx+limit/kx||y<miny-limit/ky||y>maxy+limit/ky)return Infinity;
 let best=Infinity;const a=r.r;
 for(let n=2;n<a.length;n+=2){const ax=(a[n-2]-x)*kx,ay=(a[n-1]-y)*ky,bx=(a[n]-x)*kx,by=(a[n+1]-y)*ky,dx=bx-ax,dy=by-ay;const d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/d)):0;const z=(ax+t*dx)**2+(ay+t*dy)**2;if(z<best)best=z;}
 return Math.sqrt(best);
}
export function locateRegion(features,{latitude,longitude,accuracy}){
 if(![latitude,longitude,accuracy].every(Number.isFinite)||latitude<32||latitude>40||longitude<124||longitude>132||accuracy<0||accuracy>2000)return {kind:'uncertain',ids:[]};
 const x=longitude*1e5,y=latitude*1e5,ky=111320/1e5,kx=ky*Math.cos(latitude*Math.PI/180),margin=accuracy+60;
 const inside=[],near=new Set();
 for(const f of features){for(const poly of f.polys){
  const inPoly=contains(poly[0],x,y)&&!poly.slice(1).some(r=>contains(r,x,y));if(inPoly)inside.push(f.id);
  if(poly.some(r=>edgeDistance(r,x,y,kx,ky,margin)<=margin))near.add(f.id);
 }}
 const unique=[...new Set(inside)];
 if(unique.length===1&&near.size===0)return {kind:'suggestion',ids:unique};
 return {kind:'uncertain',ids:[...new Set([...unique,...near])].slice(0,12)};
}
function mount(){
 const $=id=>document.getElementById(id),q=$('area-query'),result=$('area-result'),list=$('area-results'),current=$('area-current'),guess=$('area-guess'),loc=$('area-loc-status'),feedback=$('area-search-status'),pv=$('area-pilot-price');
 let idx=null,selected=null,suggested=null,rev=0,composing=false;
 const hide=el=>{el.hidden=true;},show=el=>{el.hidden=false;};
 function invalidate(){rev++;current.disabled=false;suggested=null;hide(guess);selected=null;hide(result)}
 function focusManual(){invalidate();q.focus();}
 function displayResults(rows){
  list.replaceChildren();for(const row of rows){const li=document.createElement('li'),btn=document.createElement('button');btn.type='button';btn.className='area-button';btn.textContent=row.label;btn.onclick=()=>choose(row);li.append(btn);list.append(li);}
 }
 async function getIndex(){if(idx)return idx;idx=await addresses();return idx;}
 async function search(){
  if(composing)return;invalidate();loc.textContent='';list.replaceChildren();const id=rev,term=q.value.trim();if(term.length<2){feedback.textContent='시·군·구 또는 읍·면·동 이름을 두 글자 이상 입력하세요.';return;}
  if(!/^[가-힣\s0-9·.]+$/u.test(term)||/\d{3,}|\d\s*$/.test(term)){feedback.textContent='시·군·구 또는 읍·면·동 이름만 입력하세요. 번지·동호수는 입력하지 마세요.';return;}
  feedback.textContent='공식 지역 목록 확인 중입니다.';try{const ix=await getIndex();if(id!==rev)return;const rows=findAddresses(ix,term);feedback.textContent=rows.length?'검색 결과 '+rows.length+'개. 해당 읍·면·동을 선택하세요.':'검색 결과 없음. 지역 이름을 확인하거나 더 구체적으로 입력해 주세요.';displayResults(rows);}catch{if(id===rev)feedback.textContent='지역 목록을 불러오지 못했습니다. 다시 검색하거나 주소 찾기를 이용해 주세요.';}
 }
 async function choose(row){
  if(!validCode(row?.id))return;invalidate();selected=row;const id=rev;q.value=row.label;list.replaceChildren();feedback.textContent='선택한 지역: '+row.label;loc.textContent='';$('area-result-title').textContent=row.label;$('area-guest').href=BASE+'#region='+row.id;const pilot=row.id===PILOT;$('area-pilot').hidden=!pilot;$('area-other').hidden=pilot;
  const badge=$('area-service-state'),visit=$('area-visit'),cta=$('area-guest');
  const applyStatus=status=>{
    if(id!==rev||selected?.id!==row.id)return;
    badge.className='area-badge '+(status==='OPEN'?'area-good':'area-wait');
    badge.textContent=status==='OPEN'?'방문 조건부 가능':status==='CLOSED'?'방문 미오픈':status==='LOADING'?'확인 중':'확인 불가';
    visit.textContent=status==='OPEN'?'운영자가 오픈한 지역입니다. 글 문의는 접수할 수 있습니다. 실제 방문은 승인 기사·일정·견적 확인 및 별도 예약 확정 후 진행합니다.':status==='CLOSED'?'현재 미오픈 지역으로 방문 수리 서비스는 제공하지 않습니다. 향후 서비스를 위한 글 문의는 남길 수 있습니다.':status==='LOADING'?'서비스 지역을 확인하는 중입니다.':'서비스 지역 상태를 확인하지 못했습니다. 다시 확인하거나 글 문의를 남겨 주세요.';
    cta.textContent=status==='OPEN'?'이 지역으로 수리 문의':'향후 수리 문의 남기기';
  };
  applyStatus('LOADING');
  void (async()=>{try{
    const data=await request(SERVICE_STATUS,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({p_code:row.id})},6500);
    applyStatus(['OPEN','CLOSED'].includes(data?.status)?data.status:'UNKNOWN');
  }catch{applyStatus('UNKNOWN');}})();
  show(result);result.focus({preventScroll:true});result.scrollIntoView({block:'start',behavior:'smooth'});
  if(pilot){pv.textContent='현재 공개된 예상 공임을 확인하는 중입니다.';try{const n=await request(PRICE,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',headers:{apikey:KEY,'content-type':'application/json'},body:'{}'},6500);if(id!==rev||selected?.id!==PILOT)return;pv.textContent=Number.isSafeInteger(n)&&n>=1000&&n<=10000000?'시범 기준 공임 '+money.format(n)+'원':'현재 공개 공임은 수리 문의 화면에서 확인해 주세요.';}catch{if(id===rev)pv.textContent='현재 공개 공임은 수리 문의 화면에서 확인해 주세요.';}}
 }
 function geoFail(message,id){if(id!==rev)return;current.disabled=false;suggested=null;hide(guess);loc.textContent=message+' 아래에서 지역을 직접 선택하세요.';q.focus();}
 function startGeo(){
  invalidate();const id=rev;loc.textContent='위치정보를 확인하는 중입니다. 권한 허용 여부는 선택하실 수 있습니다.';feedback.textContent='';list.replaceChildren();current.disabled=true;
  if(!navigator.geolocation||!isSecureContext){geoFail('현재 위치 확인을 사용할 수 없는 환경입니다.',id);return;}
  navigator.geolocation.getCurrentPosition(async p=>{
   if(id!==rev)return;const c=p.coords;
   if(!Number.isFinite(c.accuracy)||c.accuracy>2000){geoFail('위치 정확도가 낮아 지역을 확정할 수 없습니다.',id);return;}
   loc.textContent='기기에서 지역 경계를 확인 중입니다.';try{const [ix,data]=await Promise.all([getIndex(),boundaryData()]);if(id!==rev)return;const match=locateRegion(data,{latitude:c.latitude,longitude:c.longitude,accuracy:c.accuracy});const rows=match.ids.map(code=>ix.find(row=>row.id===code)).filter(Boolean);
    if(match.kind==='suggestion'&&rows.length===1){suggested=rows[0];$('area-guess-label').textContent=suggested.label;show(guess);loc.textContent='지도 기준 추정 지역입니다. 맞는 지역인지 확인해 주세요.';current.disabled=false;return;}
    if(id!==rev)return;current.disabled=false;loc.textContent='지역 경계 또는 위치 정확도가 명확하지 않습니다. 직접 지역을 선택해 주세요.';if(rows.length){feedback.textContent='주변 후보 지역입니다. 해당하는 지역을 직접 선택하세요.';displayResults(rows);}q.focus();
   }catch{geoFail('위치에서 지역을 확인하지 못했습니다.',id);}
  },err=>geoFail(err?.code===1?'위치정보 사용을 허용하지 않았습니다.':err?.code===3?'위치 확인 시간이 초과되었습니다.':'현재 위치를 확인하지 못했습니다.',id),{enableHighAccuracy:false,maximumAge:0,timeout:10000});
 }
 $('area-manual').onclick=()=>{focusManual();loc.textContent='위치정보 없이 지역을 직접 선택할 수 있습니다.';};
 current.onclick=startGeo;$('area-change-guess').onclick=()=>{focusManual();loc.textContent='직접 지역을 선택해 주세요.';};$('area-confirm-guess').onclick=()=>{const row=suggested;if(row)void choose(row);};
 $('area-form').addEventListener('submit',e=>{e.preventDefault();void search();});q.addEventListener('compositionstart',()=>{composing=true;invalidate();list.replaceChildren();});q.addEventListener('compositionend',()=>{composing=false;void search();});q.addEventListener('input',e=>{if(!e.isComposing)void search();});
 window.addEventListener('pagehide',()=>{invalidate();q.value='';list.replaceChildren();loc.textContent='';feedback.textContent='';$('area-guess-label').textContent='';$('area-result-title').textContent='';$('area-guest').href=BASE;});
}
if(typeof document!=='undefined'&&document.getElementById('area-current'))mount();
