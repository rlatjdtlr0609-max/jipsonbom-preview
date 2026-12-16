const norm=x=>typeof x==='string'&&x.length<=45?x.trim().normalize('NFKC'):'';
// Kakao bcode is a legal-dong identifier, never a submission code.
// Return official administrative rows only, ranked by hints, never auto-select.
export function regionCandidates(index,data){
 const district=typeof data?.sigunguCode==='string'?data.sigunguCode:'';
 if(!/^\d{5}$/.test(district)||!Array.isArray(index))return [];
 const h=norm(data.hname),b=norm(data.bname1)||norm(data.bname);
 const rank=row=>{const name=row.label.split(' ').at(-1);return h&&name===h?0:b&&(name===b||name.replace(/\d{1,2}동$/u,'동')===b)?1:2;};
 return index.filter(row=>/^\d{10}$/.test(row.id)&&row.id.startsWith(district)).sort((a,b)=>rank(a)-rank(b)||a.label.localeCompare(b.label,'ko'));
}
