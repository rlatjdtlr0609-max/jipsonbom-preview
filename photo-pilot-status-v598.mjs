export function pilotEnded(deadline,now=Date.now()){
 if(typeof deadline!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d\d\d\+09:00$/.test(deadline))return null;
 const end=Date.parse(deadline);
 if(!Number.isFinite(end)||!Number.isFinite(now))return null;
 return now>=end;
}
export function refreshPilot(doc,now=Date.now()){
 const row=doc.querySelector('[data-guest-photo-pilot]');
 const before=row?.querySelector('[data-pilot-before]'),after=row?.querySelector('[data-pilot-after]');
 if(!before||!after)return;
 const ended=pilotEnded(row.dataset.end,now);
 if(ended!==true)return;
 before.hidden=true;after.hidden=false;
}
if(typeof document!=='undefined'){
 let timer;
 const update=()=>{
  clearTimeout(timer);refreshPilot(document);
  const end=document.querySelector('[data-guest-photo-pilot]')?.dataset.end;
  if(pilotEnded(end)===false)timer=setTimeout(update,Math.min(2147483647,Math.max(1,Date.parse(end)-Date.now())));
 };
 update();
 addEventListener('pageshow',update);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
}
