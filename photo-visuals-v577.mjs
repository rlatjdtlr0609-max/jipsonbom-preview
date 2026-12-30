const NS='http://www.w3.org/2000/svg';
const blue='#23517a', pale='#dceef7', black='#18374e', orange='#f59c39';
const drawings=Object.freeze({
 // Neutral framing diagram: not a photograph or an invented repair appliance.
 '기본':{x:120,y:75,p:[
 ['rect',{x:54,y:38,width:132,height:86,rx:9,fill:'#f5fafc','stroke-dasharray':'6 5'}],
 ['rect',{x:101,y:58,width:38,height:32,rx:5,fill:pale}],
 ['circle',{cx:120,cy:74,r:9,fill:'#9eb8c8'}],
 ['path',{d:'M75 112h90',fill:'none',stroke:'#809eae'}]]},
 '수전·배관':{x:122,y:79,p:[
 ['rect',{x:35,y:91,width:170,height:14,rx:5,fill:'#b8d5e4'}],['path',{d:'M59 101h122l-15 21H74z',fill:pale}],['path',{d:'M120 91V60q0-22 22-22t22 22v7h-17v-7q0-7-6-7t-6 7v31z',fill:'#819eae'}],['path',{d:'M127 75h-20m3-4v8',fill:'none'}],['path',{d:'M150 77q-6 7 0 11 6-4 0-11zm-35 5q-6 7 0 11 6-4 0-11z',fill:'#46b6dd',stroke:'none'}]]},
 '욕실·변기':{x:132,y:96,p:[
 ['rect',{x:72,y:36,width:62,height:46,rx:7,fill:pale}],['path',{d:'M71 41h63m-13 8h5',fill:'none'}],['path',{d:'M78 81h103q-3 28-33 32l-5 11h-45l7-13Q80 103 78 81z',fill:'#eff8fc'}],['path',{d:'M101 86q35 13 67 0',fill:'none'}],['path',{d:'M132 93q-6 7 0 11 6-4 0-11z',fill:'#46b6dd',stroke:'none'}]]},
 '전기·조명':{x:144,y:68,p:[
 ['path',{d:'M119 28v25m-56 49h114',fill:'none'}],['path',{d:'M95 53h48l18 30H77z',fill:'#ffdd98'}],['path',{d:'M107 84q12 18 24 0m22-19 9-5m-6 21 16 1',fill:'none'}],['rect',{x:167,y:96,width:21,height:25,rx:4,fill:pale}],['path',{d:'M177 102v12',fill:'none'}]]},
 '문·창호':{x:139,y:80,p:[
 ['rect',{x:68,y:31,width:106,height:97,rx:4,fill:'#b9dbeb'}],['path',{d:'M84 43h73v85H84z',fill:'#eef8fc'}],['path',{d:'M86 46l64 10v72H86z',fill:'#dbeaf1'}],['path',{d:'M139 80h-13m39-24v67',fill:'none'}],['circle',{cx:140,cy:80,r:4,fill:'#688a9d'}]]},
 '가구·설치':{x:139,y:91,p:[
 ['path',{d:'M63 58h114v15H63z',fill:'#ceb58a'}],['path',{d:'M70 73h10v52H70zm90 0h10v52h-10z',fill:'#a98d64'}],['rect',{x:83,y:75,width:74,height:29,rx:3,fill:'#efdfbd'}],['path',{d:'M116 88h10m11 7 6 6m0-6-6 6',fill:'none'}]]},
 '실리콘·방수':{x:133,y:93,p:[
 ['rect',{x:51,y:31,width:138,height:89,rx:4,fill:pale}],['path',{d:'M52 56h136m-136 25h136m-92-49v88m45-88v88',fill:'none',stroke:'#80a9c0'}],['path',{d:'M54 106h135m-71-1 6-13 7 8 7-6 7 10',fill:'none'}],['ellipse',{cx:140,cy:107,rx:24,ry:7,fill:'#54c1e1',stroke:'none'}]]},
 '세탁기 연결':{x:161,y:74,p:[
 ['rect',{x:57,y:36,width:98,height:88,rx:7,fill:pale}],['path',{d:'M58 55h97m-83-9h18m43 0h7',fill:'none'}],['circle',{cx:106,cy:89,r:24,fill:'#92c6db'}],['circle',{cx:106,cy:89,r:16,fill:'#dff3fb'}],['path',{d:'M155 71h18V48m-9 0h16m-9 30v27q0 11 11 11h13',fill:'none'}]]},
 '배관 점검':{x:126,y:85,p:[
 ['path',{d:'M62 53h61q12 0 12 13v29h43v18h-53q-10 0-10-10V72H62z',fill:'#b8ccda'}],['path',{d:'M109 70h31m-31 14h31m17 11v18',fill:'none'}],['path',{d:'M126 86q-6 9 0 13 6-4 0-13z',fill:'#46b6dd',stroke:'none'}]]}
});
const caps=['전체 위치','고장 부위 가까이','다른 각도·모델 표시'];
function el(d,n,a={}){
 const z=d.createElementNS(NS,n);
 for(const [k,v] of Object.entries(a))z.setAttribute(k,String(v));
 return z;
}
function picture(d,kind,mode){
 const spec=drawings[kind]??drawings['기본'], svg=el(d,'svg',{viewBox:'0 0 240 144',role:'img','aria-label':(kind==='기본'?'일반 촬영 구도 예시 (사진 아님)':kind)+' '+caps[mode]});
 svg.append(el(d,'rect',{x:0,y:0,width:240,height:144,rx:12,fill:'#eaf4f7'}));
 if(mode===0){
  for(const y of [32,60,89,117])svg.append(el(d,'path',{d:'M10 '+y+'H230',stroke:'#cadfe8','stroke-width':1}));
  svg.append(el(d,'path',{d:'M65 15v112m55-112v112m55-112v112',stroke:'#d3e6ef','stroke-width':1}));
 }
 const g=el(d,'g',{'stroke':black,'stroke-width':mode===1?1.8:2.5,'stroke-linecap':'round','stroke-linejoin':'round'});
 if(mode===1)g.setAttribute('transform','translate('+(120-spec.x*1.67)+' '+(72-spec.y*1.67)+') scale(1.67)');
 if(mode===2){g.setAttribute('transform','translate(225 13) scale(-.88 .9) skewX(-7)');svg.append(el(d,'path',{d:'M20 129l185-27m-60-79 69 14',stroke:'#bed8e5','stroke-width':2}));}
 for(const [n,a] of spec.p)g.append(el(d,n,a));svg.append(g);
 if(mode===1){svg.append(el(d,'circle',{cx:120,cy:72,r:24,fill:'none',stroke:orange,'stroke-width':3,'stroke-dasharray':'5 4'}));}
 if(mode===2){svg.append(el(d,'path',{d:'M170 25q26 1 38 22m-10-4 10 4-1-11',fill:'none',stroke:blue,'stroke-width':2.6,'stroke-linecap':'round','stroke-linejoin':'round'}));}
 svg.append(el(d,'path',{d:'M13 29V14h15m184 0h15v15m0 84v16h-15m-184 0H13v-16',fill:'none',stroke:blue,'stroke-width':2}));
 return svg;
}
export function enableVisualGuide(list,d,kind,lines){
 list.className='jsb-shot-list';
 const styleId='jsb-photo-visuals-v577';
 if(!d.getElementById(styleId)){
  const css=d.createElement('link');css.id=styleId;css.rel='stylesheet';
  css.href=new URL('./photo-visuals-v577.css',import.meta.url).href;d.head?.append(css);
 }
 for(const [i,line] of lines.entries()){
  const item=d.createElement('li'),fig=d.createElement('figure'),fc=d.createElement('figcaption'),heading=d.createElement('strong'),copy=d.createElement('span');
  heading.textContent=(i+1)+'. '+caps[i];copy.textContent=line;fc.append(heading,copy);
  if(kind==='수전·배관'){
   const tile=d.createElement('span'),img=d.createElement('img');tile.className='jsb-photo-crop';tile.dataset.shot=String(i);
   img.alt='수전 촬영 이미지: '+caps[i];img.loading='lazy';img.decoding='async';
   img.src=new URL('./photo-example-v577.webp',import.meta.url).href;
   img.addEventListener('error',()=>tile.replaceWith(picture(d,kind,i)),{once:true});tile.append(img);fig.append(tile,fc);
  }else fig.append(picture(d,kind,i),fc);
  item.append(fig);list.append(item);
 }
}
