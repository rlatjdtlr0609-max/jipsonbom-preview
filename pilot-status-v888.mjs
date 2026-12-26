// Public read-only exact pilot region state. Never opens a region or enables reservations.
const API='https://krcfrvwiasbgttdprptd.supabase.co/rest/v1/rpc/jsb_service_area_status_v883';
const KEY='sb_publishable_z5Mt01q6ryxXtdGfptUPfw_F-lXl4Ss';
export async function showPilotStatus(root=document,transport=fetch){
 const nodes=[...root.querySelectorAll('[data-jsb-area-pilot]')];if(!nodes.length)return;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
 let message='광명 일직동 · 지역 상태 확인 불가 (다시 확인해 주세요)';
 try{
  const res=await transport(API,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({p_code:'4121065500'}),signal:controller.signal});
  if(res.ok){const item=await res.json();if(item?.status==='OPEN')message='광명 일직동 · 방문 조건부 가능 (기사·일정·예약 확인 필요)';else if(item?.status==='CLOSED')message='광명 일직동 · 방문 미오픈 (글 문의 가능)';}
 }catch{}finally{clearTimeout(timer);}
 nodes.forEach(n=>n.textContent=message);
}
if(typeof document!=='undefined')void showPilotStatus();
