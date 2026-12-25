const norm=x=>typeof x==='string'&&x.length<=45?x.trim().normalize('NFKC'):'';
// Kakao bcode is a legal-dong identifier, never a submission code.
// Return official administrative rows only. Legal-dong names rank choices but cannot establish administrative identity.
export function regionCandidates(index,data){
 const district=typeof data?.sigunguCode==='string'?data.sigunguCode:'';
 if(!/^\d{5}$/.test(district)||!Array.isArray(index))return [];
 const h=norm(data.hname),b=norm(data.bname1)||norm(data.bname);
 const rank=row=>{const name=row.label.split(' ').at(-1);return h&&name===h?0:b&&(name===b||name.replace(/\d{1,2}동$/u,'동')===b)?1:2;};
 return index.filter(row=>/^\d{10}$/.test(row.id)&&row.id.startsWith(district)).sort((a,b)=>rank(a)-rank(b)||a.label.localeCompare(b.label,'ko'));
}

// Kakao's showMoreHName=true emits an administrative name if it differs from bname.
// If the SDK sends no hname, accept only a unique exact legal-name match in the official
// administrative catalog, with no numbered sibling that could make it ambiguous.
// Never pass bcode itself. User confirmation remains mandatory.
export function preferredRegion(rows,data){
 if(!Array.isArray(rows))return null;
 const h=norm(data?.hname),b=norm(data?.bname);
 const name=row=>row.label.split(' ').at(-1);
 const target=h||b;
 if(!target)return null;
 const matches=rows.filter(row=>name(row)===target);
 if(matches.length!==1)return null;
 if(!h&&rows.some(row=>row!==matches[0]&&name(row).replace(/\d{1,2}동$/u,'동')===target))return null;
 return matches[0];
}

// Show directly matching candidates first. Preserve the other district options behind
// an explicit expansion; postal/administrative boundaries must not be guessed.
export function matchingRegions(rows,data){
 const h=norm(data?.hname),b=norm(data?.bname1)||norm(data?.bname);
 const name=row=>row.label.split(' ').at(-1);
 const preferred=preferredRegion(rows,data);
 if(preferred)return [preferred];
 const hints=rows.filter(row=>(h&&name(row)===h)||(b&&(name(row)===b||name(row).replace(/\d{1,2}동$/u,'동')===b)));
 return hints.length?hints:rows;
}
