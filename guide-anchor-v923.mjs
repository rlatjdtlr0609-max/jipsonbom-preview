// WORK923: correct late-layout shifts for local guide anchors; do not intercept external links.
document.documentElement.classList.add("w923-guide-anchor");
const findAnchor = () => {
  if (!location.hash) return null;
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return null; }
  return document.getElementById(id);
};
let userMoved = false;
for (const event of ['wheel','touchmove']) window.addEventListener(event,()=>{userMoved=true;},{passive:true});
window.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key)) userMoved=true;});
function alignAnchor(){
  const target=findAnchor(); if(!target)return;
  // Open only the explicit policy disclosure when its own public ID is linked.
  if(target.matches('.w888-policy-card')){const details=target.querySelector('details');if(details)details.open=true;}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!userMoved&&target===findAnchor()){try{target.scrollIntoView({block:'start',behavior:'auto'});}catch{target.scrollIntoView(true);}}
  }));
}
window.addEventListener('hashchange',()=>{userMoved=false;alignAnchor();});
document.addEventListener('click',event=>{
  const a=event.target.closest?.('a[href]');
  if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  let u;try{u=new URL(a.href,location.href);}catch{return;}
  if(u.origin!==location.origin||u.pathname!==location.pathname||u.search!==location.search||!u.hash)return;
  if(u.hash===location.hash){userMoved=false;alignAnchor();}
});
const alignInitial=()=>{if(!userMoved){alignAnchor();document.fonts?.ready.then(()=>{if(!userMoved)alignAnchor();});}};
if(document.readyState==='complete')alignInitial();else window.addEventListener('load',alignInitial,{once:true});
