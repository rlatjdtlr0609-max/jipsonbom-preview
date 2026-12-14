'use strict';
/* WORK451: only a local three-photo carousel, no network endpoints or storage. */
(() => {
 const controls=document.querySelector('[data-hero-carousel]');
 const img=document.querySelector('.hy-hero-primary .hy-hero-img');
 if(!controls||!img)return;
 const buttons=[...controls.querySelectorAll('[data-slide]')];
 const counter=controls.querySelector('.hero-carousel-count');
 const toggle=controls.querySelector('.hero-carousel-toggle');
 const photos=[
   {src:img.getAttribute('src'),alt:img.alt},
   {src:'./assets/hero-female-faucet-realistic-20261214.webp',alt:'밝은 집 주방에서 수전을 수리하는 여성 기사 · AI 생성 시연 사진'},
   {src:'./assets/hero-male-door-realistic-20261214.webp',alt:'밝은 집 안에서 문 경첩을 수리하는 남성 기사 · AI 생성 시연 사진'}
 ];
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const preloaded=photos.map(p=>{const image=new Image();image.src=p.src;return image;});
 let active=0, timer=null, paused=motion.matches, busy=false;
 const stop=()=>{clearTimeout(timer);timer=null;};
 const updateToggle=()=>{
  toggle.textContent=paused?'▶':'Ⅱ';
  const label=paused?'자동 재생 시작':'자동 재생 일시 정지';
  toggle.setAttribute('aria-label',label);toggle.title=label;
 };
 const schedule=()=>{
  stop();
  if(!paused&&!document.hidden&&!controls.matches(':focus-within')&&!busy){
   timer=setTimeout(()=>show((active+1)%photos.length,false),5500);
  }
 };
 const show=async(index,manual)=>{
  if(busy||!photos[index])return;
  stop();busy=true;
  try{
   await preloaded[index].decode();
   if(index!==active){
    img.src=photos[index].src;img.alt=photos[index].alt;
    active=index;
    counter.textContent=String(active+1).padStart(2,'0')+' / 03';
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
    if(!motion.matches){
     img.classList.remove('carousel-transition');void img.offsetWidth;
     img.classList.add('carousel-transition');
    }
   }
  }catch{ /* keep existing photograph if an image is unavailable */ }
  finally {busy=false;schedule();}
 };
 buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i,true)));
 toggle.addEventListener('click',()=>{paused=!paused;updateToggle();schedule();});
 controls.addEventListener('focusin',stop);
 controls.addEventListener('focusout',()=>setTimeout(schedule,0));
 document.addEventListener('visibilitychange',schedule);
 motion.addEventListener?.('change',event=>{paused=event.matches;updateToggle();schedule();});
 updateToggle();schedule();
})();
