const max=12,code=/^[0-9]{10}$/;
const norm=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const flat=x=>norm(x).replace(/ /g,'');
export function buildAddressIndex(input){
 if(input?.version!=='MOIS-20261111'||!Array.isArray(input.items)||input.items.length!==3631)throw Error('CATALOG');
 const seen=new Set();
 return input.items.map(item=>{
   if(!Array.isArray(item)||item.length!==2||!code.test(item[0])||seen.has(item[0])||typeof item[1]!=='string'||item[1].length<3||item[1].length>100)throw Error('CATALOG');
   seen.add(item[0]);return {id:item[0],label:item[1],key:flat(item[1]),words:norm(item[1]).split(' ')};
 });
}
export function findAddresses(index, typed){
 const q=norm(typed),tight=flat(q);
 if(tight.length<2||tight.length>80)return [];
 return index.map(x=>{
  if(x.id===tight)return [x,0];
  const terms=q.split(' ');
  if(!terms.every(p=>x.key.includes(p))){
   // Legal-dong names may omit the administrative subdivision number.
   // Only show candidates; the customer still selects a specific dong.
   const alias=x.words.map(w=>w.replace(/(?<=[가-힣])[0-9]{1,2}(?=동$)/u,'')).join('');
   if(alias===x.key||!terms.every(p=>x.key.includes(p)||(/^[가-힣]+동$/u.test(p)&&alias.includes(p))))return null;
   return [x,6];
  }
  if(x.key===tight)return [x,1];
  if(x.words.some(p=>p===tight))return [x,2];
  if(x.key.startsWith(tight)||x.words.some(p=>p.startsWith(tight)))return [x,3];
  if(x.key.includes(tight))return [x,4];
  return [x,5];
 }).filter(Boolean).sort((a,b)=>a[1]-b[1]||a[0].label.localeCompare(b[0].label,'ko')||a[0].id.localeCompare(b[0].id)).slice(0,max).map(x=>x[0]);
}
