// Existing DEV-only user RPC transport; no service keys or public admin operations.
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const ORIGIN='https://ohwkywomdqgcnptsnhwk.supabase.co';
const own=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const uuid=x=>typeof x==='string'&&UUID.test(x);
const nullableId=x=>x===null||uuid(x);
const ver=x=>Number.isInteger(x)&&x>=0&&x<=2147483647;
const data=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const allowedErrors=new Set(['AUTH_REQUIRED','LOGIN_REQUIRED','ACCESS_DENIED','WORKER_APPLICATION_REQUIRED','STALE_VERSION','IDEMPOTENCY_CONFLICT','INVALID_CASE_DECISION','INVALID_REPAIR_STATE','REASON_REQUIRED','INVALID_INPUT','WORKER_PREFERENCES_REQUIRED','UNKNOWN_SKILL_OR_REGION','INVALID_AVAILABILITY','EXPLICIT_CONSENTS_REQUIRED','OWN_PREFERENCES_ONLY','PROVIDER_INPUT_REQUIRED','PROVIDER_STATE_CONFLICT','VERIFIED_DOCUMENT_REQUIRED','BUSINESS_CHANGE_REVIEW_REQUIRED','MANAGEMENT_SCOPE_REQUIRED','MANAGEMENT_AUTH_REQUIRED']);
const allowed=(name,a,actor)=>{
 switch(name){
 case 'jsb_apply':return own(a,['p_kind'])&&a.p_kind==='worker';
 case 'jsb_w06_operations_read':return own(a,['p_resource','p_target'])&&a.p_resource==='own_worker_preferences'&&a.p_target===null;
 case 'jsb_w05_management_read':return own(a,['p_resource','p_target'])&&['regions','prices'].includes(a.p_resource)&&a.p_target===null;
 case 'jsb_w06_submit_preferences':return own(a,['p_target','p_version','p_key','p_data'])&&a.p_target===actor&&ver(a.p_version)&&uuid(a.p_key)&&data(a.p_data);
 case 'jsb_w09_read':return own(a,['p_role','p_booking','p_evidence'])&&['customer','worker'].includes(a.p_role)&&nullableId(a.p_booking)&&a.p_evidence===null;
 case 'jsb_w09_command':return own(a,['p_booking','p_action','p_version','p_key','p_data'])&&uuid(a.p_booking)&&['aftercare','case_note','case_worker_update'].includes(a.p_action)&&ver(a.p_version)&&uuid(a.p_key)&&data(a.p_data);
 case 'jsb_w418_recommendation':return own(a,['p_action','p_org','p_job','p_membership'])&&((a.p_action==='company_candidates'&&uuid(a.p_org)&&a.p_job===null&&a.p_membership===null)||(a.p_action==='recommend'&&uuid(a.p_org)&&uuid(a.p_job)&&uuid(a.p_membership))||(a.p_action==='customer_list'&&a.p_org===null&&uuid(a.p_job)&&a.p_membership===null));
 case 'jsb_w10_provider_read':return own(a,['p_domain','p_view','p_target'])&&a.p_domain==='repair'&&a.p_view==='self'&&nullableId(a.p_target);
 case 'jsb_w10_provider_command':return own(a,['p_domain','p_action','p_target','p_data','p_key'])&&a.p_domain==='repair'&&['profile','submit_document','invite','respond_invite','withdraw_invite','end_membership','region_add','region_remove'].includes(a.p_action)&&(a.p_action==='profile'?a.p_target===null:uuid(a.p_target))&&uuid(a.p_key)&&data(a.p_data);
 default:return false;
 }
};
export function createDevRpc({supabase,origin=ORIGIN,publishableKey,getAccount,getEpoch,transport=fetch}){
 if(origin!==ORIGIN||typeof publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]{20,200}$/.test(publishableKey)||typeof getEpoch!=='function')throw Error('DEV_RPC_CONFIG_DENIED');
 return async(name,args)=>{
  const actor=getAccount(),epoch=getEpoch();if(!uuid(actor))throw Error('LOGIN_REQUIRED');
  if(!allowed(name,args,actor))throw Error('RPC_NOT_ALLOWED');
  const body=JSON.stringify(args);if(new TextEncoder().encode(body).length>8500)throw Error('INVALID_INPUT');
  const still=()=>{if(actor!==getAccount()||epoch!==getEpoch())throw Error('ACCOUNT_CHANGED');};
  const s=await supabase.auth.getSession();still();
  const session=s?.data?.session;if(s?.error||session?.user?.id!==actor||!JWT.test(session?.access_token??''))throw Error('LOGIN_REQUIRED');
  let r,d;
  try{r=await transport(origin+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:publishableKey,authorization:'Bearer '+session.access_token,'content-type':'application/json',accept:'application/json'},body,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});still();const reader=r.body?.getReader();if(reader){const chunks=[];let n=0;while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>1024*1024){await reader.cancel();throw Error('RESP_UNVERIFIED');}chunks.push(value);}const full=new Uint8Array(n);let p=0;for(const c of chunks){full.set(c,p);p+=c.length;}d=JSON.parse(new TextDecoder().decode(full));}else throw Error('RESP_UNVERIFIED');still();}catch(e){still();if(e?.message==='RESP_UNVERIFIED')throw e;throw Error('UPSTREAM_FAILURE');}
  if(!r.ok){const detail=[d?.message,d?.code].find(x=>allowedErrors.has(x));throw Error(detail??(r.status===401?'AUTH_REQUIRED':r.status===403?'ACCESS_DENIED':r.status===409?'STALE_VERSION':'UPSTREAM_FAILURE'));}
  if(d===null||typeof d!=='object')throw Error('RESP_UNVERIFIED');return d;
 };
}
