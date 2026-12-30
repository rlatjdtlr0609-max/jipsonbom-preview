// WORK942: existing deep links survive sticky headers, late catalogue rendering,
// fonts and direct hash clicks; explicit input disables automatic realignment.
document.documentElement.classList.add('w923-guide-anchor');
const findAnchor=()=>{
 if(!location.hash)return null;
 try{const id=decodeURIComponent(location.hash.slice(1));return document.getElementById(id);}catch{return null;}
};
let userMoved=false,queued=0,retryTimers=[];
for(const event of ['wheel','touchmove','pointerdown'])window.addEventListener(event,e=>{
 if(event!=='pointerdown'||!e.target.closest?.('a[href]'))userMoved=true;
},{passive:true});
window.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key))userMoved=true;});
function stickyClearance(){
 const header=document.querySelector('.w855-header');
 const clearance=header?Math.ceil(header.getBoundingClientRect().height)+14:18;
 document.body.style.setProperty('--w942-header-clearance',clearance+'px');
 return clearance;
}
function alignAnchor(){
 const target=findAnchor();if(!target||userMoved)return;
 if(target.matches('.w888-policy-card')){const details=target.querySelector('details');if(details)details.open=true;}
 const enclosing=target.closest('details');if(enclosing&&!enclosing.open)enclosing.open=true;
 const header=stickyClearance();
 cancelAnimationFrame(queued);queued=requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(userMoved||target!==findAnchor())return;
  const y=target.getBoundingClientRect().top+window.scrollY-header;
  try{window.scrollTo({top:Math.max(0,y),behavior:'instant'});}catch{window.scrollTo(0,Math.max(0,y));}
 }));
}
function schedule(){
 retryTimers.forEach(clearTimeout);retryTimers=[];
 alignAnchor();for(const t of [120,450,1100,2200])retryTimers.push(setTimeout(alignAnchor,t));
}
window.addEventListener('hashchange',()=>{userMoved=false;schedule();});
document.addEventListener('click',event=>{
 const a=event.target.closest?.('a[href]');
 if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 let u;try{u=new URL(a.href,location.href);}catch{return;}
 if(u.origin!==location.origin||u.pathname!==location.pathname||u.search!==location.search||!u.hash)return;
 if(u.hash===location.hash){userMoved=false;schedule();}
});
if(typeof ResizeObserver==='function'){
 const header=document.querySelector('.w855-header');if(header)new ResizeObserver(()=>{stickyClearance();if(!userMoved)alignAnchor();}).observe(header);
}
const ready=()=>{if(!userMoved){schedule();document.fonts?.ready.then(()=>{if(!userMoved)alignAnchor();});}};
stickyClearance();if(document.readyState==='complete')ready();else window.addEventListener('load',ready,{once:true});
