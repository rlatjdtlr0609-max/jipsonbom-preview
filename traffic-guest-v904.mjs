const API='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/jsb_traffic_guest_v904';
const KEY='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
const storageKey='jsb-traffic-day-v904';
export async function recordGuestVisit({win=window,transport=fetch,now=new Date()}={}){
 try{
  const host=win.location.hostname;
  const origin=host==='rlatjdtlr0609-max.github.io'?'home':host==='jipsonbom-staging.pages.dev'?'portal':null;
  if(!origin||win.navigator.globalPrivacyControl===true||win.navigator.doNotTrack==='1'||win.doNotTrack==='1'||win.localStorage.getItem('jsb-traffic-optout-v904')==='1')return false;
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).filter(x=>x.type!=='literal').map(x=>x.value).join('-');
  let x;try{x=JSON.parse(win.localStorage.getItem(storageKey))}catch{}
  if(!x||x.day!==day||typeof x.id!=='string'||!/^[a-f0-9-]{36}$/.test(x.id)){
   x={day,id:win.crypto.randomUUID()};win.localStorage.setItem(storageKey,JSON.stringify(x));
  }
  const r=await transport(origin==='portal'?'/api/traffic-v904':API,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({p_origin:origin,p_browser:x.id}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true});
  return r.ok&&await r.json()===true;
 }catch{return false;}
}
if(typeof window!=='undefined'){
 const buttons=document.querySelectorAll('[data-traffic-optout]');
 const refresh=()=>{try{const off=window.localStorage.getItem('jsb-traffic-optout-v904')==='1';for(const b of buttons){b.textContent=off?'접속 통계 참여하기':'이 브라우저 통계 제외';b.setAttribute('aria-pressed',String(off));}}catch{for(const b of buttons)b.disabled=true;}};
 for(const b of buttons)b.addEventListener('click',()=>{try{const k='jsb-traffic-optout-v904';if(window.localStorage.getItem(k)==='1')window.localStorage.removeItem(k);else{window.localStorage.setItem(k,'1');window.localStorage.removeItem(storageKey);}refresh();}catch{}});
 refresh();
 if(document.visibilityState!=='prerender')void recordGuestVisit();
}

