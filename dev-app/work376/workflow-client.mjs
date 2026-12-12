// WORK376: browser-side GitHub/Supabase DEV business API.
import {registerMember,signInMember,requestPhoneVerification,confirmPhoneVerification} from './auth-client.mjs?v=work407';
const endpoint='https://ohwkywomdqgcnptsnhwk.supabase.co/functions/v1/jsb-dev-app-preview/api';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const cmds=new Set(['claim','submit_quote','accept_quote','reject_quote',
 'propose_slot','accept_slot','cancel']);
const repairs=new Set(['depart','arrive','start','check','worker_done','labor_offer',
 'labor_agree','customer_confirm','visit_exception','payment_report']);
const ensureId=(id)=>{if(typeof id!=='string'||!uuid.test(id))throw Error('INVALID_IDENTIFIER');return id;};
const hexKey=crypto=>{const a=new Uint8Array(32);crypto.getRandomValues(a);
 return Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');};
export function createWork376Client({supabase,transport=fetch,random=crypto,phoneOtpEnabled=false}={}){
 if(!supabase?.auth||typeof transport!=='function')throw Error('SUPABASE_AUTH_REQUIRED');
 async function api(path,{method='GET',payload,key}={}){
  const {data,error}=await supabase.auth.getSession();
  if(error||typeof data?.session?.access_token!=='string')
   throw Error('LOGIN_REQUIRED');
  const headers={Authorization:'Bearer '+data.session.access_token};
  if(payload!==undefined)headers['Content-Type']='application/json';
  if(key)headers['Idempotency-Key']=key;
  const res=await transport(endpoint+path,{method,headers,
   ...(payload===undefined?{}:{body:JSON.stringify(payload)}),
   redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});
  const body=await res.json().catch(()=>null);
  if(!res.ok)throw Error(typeof body?.error==='string'&&/^[A-Z0-9_]+$/.test(body.error)?
   body.error:'WORKFLOW_API_FAILED');
  return body;
 }
 // All immediate writes require a caller-stable idempotency key. Never
// silently invent a new key on each retry or double-click.
const post=(path,version,data,key)=>{
 const valid=typeof key==='string'&&(
  path==='/customer/requests'?/^[a-f0-9]{64}$/.test(key):uuid.test(key));
 if(!valid)throw Error('STABLE_IDEMPOTENCY_KEY_REQUIRED');
 return api(path,{method:'POST',key,payload:{version,data}});
};
// One immutable command per user action. A timeout must NOT trigger a new
// idempotency key for the same reservation, quote or completion attempt.
const prepareOnce=(path,version,data)=>{
 if(!Number.isInteger(version)||version<0||version>2147483647||
  !data||typeof data!=='object'||Array.isArray(data))
  throw Error('COMMAND_PAYLOAD_INVALID');
 let snapshot;
 try{snapshot=JSON.parse(JSON.stringify(data));}
 catch{throw Error('COMMAND_PAYLOAD_INVALID');}
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))
  throw Error('COMMAND_PAYLOAD_INVALID');
 const key=random.randomUUID();
 if(!uuid.test(key))throw Error('INVALID_IDEMPOTENCY_KEY');
 let inflight=null,finished=false,last;
 const submit=()=>{
  if(finished)return Promise.resolve(last);
  if(inflight)return inflight;
  inflight=post(path,version,snapshot,key).then(x=>{
   finished=true;last=x;return x;
  }).finally(()=>{inflight=null;});
  return inflight;
 };
 return Object.freeze({submit,retry:submit});
};
 return Object.freeze({
  signUp:args=>registerMember({...args,auth:supabase.auth}),
  signIn:args=>signInMember({...args,auth:supabase.auth}),
  requestPhoneVerification:args=>requestPhoneVerification({
   ...args,auth:supabase.auth,smsConfigured:phoneOtpEnabled
  }),
  confirmPhoneVerification:args=>confirmPhoneVerification({
   ...args,auth:supabase.auth,smsConfigured:phoneOtpEnabled
  }),
  me:()=>api('/me'),
  // Create one attempt when the customer presses Submit. Reusing the same
  // immutable payload + 256-bit idempotency key after timeout prevents double
  // intake. Never auto-send SMS or store private form fields on remote services.
  prepareIntake:data=>{
   if(!data||typeof data!=='object'||Array.isArray(data))
    throw Error('INTAKE_PAYLOAD_INVALID');
   let snapshot;
   try{snapshot=JSON.parse(JSON.stringify(data));}
   catch{throw Error('INTAKE_PAYLOAD_INVALID');}
   if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))
    throw Error('INTAKE_PAYLOAD_INVALID');
   const key=hexKey(random);
   let settled=false,value,inflight;
   const submit=()=>{
    if(settled)return Promise.resolve(value);
    if(inflight)return inflight;
    inflight=post('/customer/requests',1,snapshot,key).then(result=>{
     settled=true;value=result;return result;
    }).finally(()=>{inflight=null;});
    return inflight;
   };
   return Object.freeze({submit,retry:submit});
  },
  // Prefer prepareIntake(data).submit()/retry() in every customer-facing form.
  submitIntake:(data,key)=>{
   if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw Error('INTAKE_KEY_INVALID');
   return post('/customer/requests',1,data,key);
  },
  myIntakes:()=>api('/customer/requests'),
  workerJobs:()=>api('/worker/jobs'),
  jobDetails:id=>api('/jobs/'+ensureId(id)),
  command:(id,action,version,data={},key)=>{
   ensureId(id);if(!cmds.has(action))throw Error('COMMAND_DENIED');
   return post('/jobs/'+id+'/commands/'+action,version,data,key);
  },
  // Use prepareCommand() for user-visible Retry buttons; do not generate
  // a fresh idempotency key after a network timeout.
  prepareCommand:(id,action,version,data={})=>{
   ensureId(id);if(!cmds.has(action))throw Error('COMMAND_DENIED');
   return prepareOnce('/jobs/'+id+'/commands/'+action,version,data);
  },
  prepareRepairCommand:(id,action,version,data={})=>{
   ensureId(id);if(!repairs.has(action))throw Error('REPAIR_COMMAND_DENIED');
   return prepareOnce('/bookings/'+id+'/commands/'+action,version,data);
  },
  prepareDevEvidenceRegister:(id,version,phase)=>
   prepareOnce('/bookings/'+ensureId(id)+'/dev-evidence/register',version,{phase}),
  prepareDevEvidenceReview:(id,version,evidence_id,decision)=>
   prepareOnce('/bookings/'+ensureId(id)+'/dev-evidence/review',version,{evidence_id:ensureId(evidence_id),decision}),
  pricePreflight:id=>api('/worker/prices/'+ensureId(id)),
  prepareOfficialPriceAck:(id,version,priceVersion,officialPrice,fee)=>
   prepareOnce('/jobs/'+ensureId(id)+'/price-ack',version,{
    price_version:priceVersion,official_price_krw:officialPrice,fee_krw:fee}),
  acknowledgeOfficialPrice:(id,version,priceVersion,officialPrice,fee,key)=>
   post('/jobs/'+ensureId(id)+'/price-ack',version,{
    price_version:priceVersion,official_price_krw:officialPrice,fee_krw:fee},key),
  myVirtualCash:()=>api('/worker/cash'),
  bookings:role=>{
   if(!['worker','customer'].includes(role))throw Error('ROLE_NOT_SUPPORTED');
   return api('/'+role+'/bookings');
  },
  bookingDetails:(role,id)=>{
   if(!['worker','customer'].includes(role))throw Error('ROLE_NOT_SUPPORTED');
   return api('/'+role+'/bookings/'+ensureId(id));
  },
  repairCommand:(id,action,version,data={},key)=>{
   ensureId(id);if(!repairs.has(action))throw Error('REPAIR_COMMAND_DENIED');
   return post('/bookings/'+id+'/commands/'+action,version,data,key);
  }
 });
}
