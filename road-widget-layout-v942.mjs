// Kakao's embed SDK writes a second iframe into a same-origin about:blank
// wrapper. Its inline HTML styles can be blocked by our unchanged CSP.
// Size only the local wrapper/viewer element via CSSOM; never inspect the
// remote address-search document or messages.
export function repairWidgetLayout(box,active,onReady=()=>{},onError=()=>{}){
 const frames=new WeakSet(),docs=new WeakMap();const localObservers=new Set();
 let ready=false,signaled=false,viewerFound=false,timer=null,watch=null,observer=null,disposed=false;
 const set=(el,props)=>{if(!el)return;for(const [k,v] of Object.entries(props))el.style.setProperty(k,v,'important');};
 function finish(){if(!active()||ready||disposed)return;signaled=true;if(!viewerFound)return;ready=true;onReady();stop();}
 function listen(frame){viewerFound=true;if(!frames.has(frame)){frames.add(frame);frame.addEventListener('load',finish,{once:true});}}
 function size(){
  if(disposed)return;if(!active()){stop();return;}
  for(const layer of box.children){
   if(layer.tagName!=='DIV')continue;
   set(layer,{position:'relative',width:'100%',height:'100%','max-width':'100%','min-width':'0',overflow:'visible'});
   for(const outer of layer.querySelectorAll('iframe')){
    set(outer,{display:'block',position:'relative',width:'100%',height:'100%','max-width':'100%','min-width':'0',border:'0',margin:'0',padding:'0'});
    try{
     // contentDocument is null for cross-origin frames. Only Kakao's *local*
     // about:blank container is inspected. Observe before document.write runs,
     // so the nested viewer load cannot race our listener on a fast network.
     if(outer.getAttribute('src')==='about:blank'){
      const local=outer.contentDocument;
      if(local){
       if(!docs.has(local)){const mo=new MutationObserver(size);mo.observe(local,{childList:true,subtree:true});docs.set(local,mo);localObservers.add(mo);}
       set(local.documentElement,{margin:'0',padding:'0',width:'100%',height:'100%',overflow:'visible'});
       set(local.body,{margin:'0',padding:'0',width:'100%',height:'100%',overflow:'visible'});
       const nested=local.querySelector('iframe');
       if(nested){
        set(nested,{display:'block',position:'relative',width:'100%',height:'100%','max-width':'100%','min-width':'0',border:'0',margin:'0',padding:'0',overflow:'auto'});
        nested.setAttribute('scrolling','auto');listen(nested);
       }
      }
     }else if(outer.getAttribute('src'))listen(outer);
    }catch{}
   }
  }
  // Once a signal and a layout exist, terminate all polling/observers; browser
  // resizing remains percentage-based, SDK onresize updates outer height.
  if(signaled&&viewerFound)finish();
 }
 function stop(){disposed=true;clearInterval(timer);clearTimeout(watch);observer?.disconnect();for(const mo of localObservers)mo.disconnect();localObservers.clear();}
 observer=new MutationObserver(size);observer.observe(box,{childList:true,subtree:true});
 timer=setInterval(size,120);
 watch=setTimeout(()=>{
  if(!active()||disposed)return;
  size();
  if(viewerFound){
   // A valid viewer may have loaded before we got its load event. Keep the
   // visible, sized frame and manual fallback rather than erasing it. This
   // only confirms layout availability, not successful external search.
   finish();
  }else{stop();onError();}
 },12000);
 size();
 return {finish,stop};
}
