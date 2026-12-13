// WORK391: UI orchestration ONLY; real permissions, prices and writes are
// exclusively decided by existing WORK376 Edge + Supabase Auth + RLS/RPC.
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const allowedStates={
 claim:['PUBLISHED'],
 submit_quote:['CLAIMED'],
 accept_quote:['CUSTOMER_APPROVAL_PENDING'],
 reject_quote:['CUSTOMER_APPROVAL_PENDING'],
 propose_slot:['APPROVAL_PENDING_BOOKING'],
 accept_slot:['APPROVAL_PENDING_BOOKING']
};
const customerDecisions=new Set(['accept_quote','reject_quote','accept_slot']);
const deny=msg=>{throw Error(msg);};
const isInt=n=>Number.isSafeInteger(n)&&n>=1&&n<=999999999999;
export function createWork391DevController({workflow,auth}={}){
 if(!workflow?.signUp||!workflow?.signIn||!workflow?.me||!workflow?.prepareIntake||
  !workflow?.prepareCommand||!auth?.getUser||!auth?.signOut)
  deny('WORK391_CLIENT_REQUIRED');
 let identity=null,me=null,selected=null;
 let intakeAttempt=null,commandAttempt=null,priceAttempt=null;
 let epoch=0,commandRunning=null;
 const signed=()=>identity?.id&&me?.user_id===identity.id;
 const consistent=(stamp,account)=>{
  if(stamp!==epoch||identity?.id!==account)deny('WORK392_SESSION_CHANGED');
 };
 const ready=()=>signed()&&me?.email_verified===true&&me?.phone_verified===true&&me?.repair_intake_ready===true;
 const clear=()=>{epoch++;identity=null;me=null;selected=null;intakeAttempt=null;
  commandAttempt=null;priceAttempt=null;commandRunning=null;};
 const verify=async()=>{
  const started=epoch;
  const user=await auth.getUser();
  if(started!==epoch)deny('WORK392_SESSION_CHANGED');
  if(user?.error||!UUID.test(user?.data?.user?.id||'')){clear();deny('WORK391_LOGIN_REQUIRED');}
  const live=await workflow.me();
  if(started!==epoch)deny('WORK392_SESSION_CHANGED');
  if(live?.authenticated!==true||live?.environment!=='development'||
     live?.user_id!==user.data.user.id){clear();deny('WORK391_IDENTITY_MISMATCH');}
  if(identity?.id&&identity.id!==user.data.user.id){
   // Signing into a different account invalidates all previous attempts.
   clear();
  }
  identity={id:user.data.user.id};me=live;
  return Object.freeze({authenticated:true,account_id:identity.id,
   email_verified:me.email_verified===true,phone_verified:me.phone_verified===true,
   intake_ready:ready(),environment:'DEV_ONLY'});
 };
 const pickPayload=p=>{
  if(!p||typeof p!=='object')deny('INTAKE_INVALID');
  const name=String(p.name||'').trim(),phone=String(p.phone||'').replace(/[ -]/g,'');
  const category=String(p.category||'').trim(),description=String(p.description||'').trim();
  const address=String(p.address||'').trim();
  if(!name||name.length>80||!/^0[0-9]{7,10}$/.test(phone)||
     !category||category.length>80||!description||description.length>2000||
     !address||address.length>300||p.terms!==true||p.privacy!==true||
     p.contactConfirmed!==true)deny('INTAKE_VALIDATED_INPUT_REQUIRED');
  return {name,phone,category,description,address,
   terms:true,privacy:true,contactConfirmed:true,policyVersion:'work01-dev-v1',
   work11:{photos:0,videos:0,address:{id:null,detail:''}}};
 };
 const intake=async(payload)=>{
  // Same payload/identity -> reuse stable 256-bit key on retries/double-clicks.
  await verify();
  if(!ready())deny('VERIFIED_EMAIL_AND_PHONE_REQUIRED');
  const stamp=epoch;
  const immutable=pickPayload(payload),fingerprint=identity.id+'|'+JSON.stringify(immutable);
  if(!intakeAttempt||intakeAttempt.fingerprint!==fingerprint){
   intakeAttempt={fingerprint,prepared:workflow.prepareIntake(immutable)};
  }
  const currentAttempt=intakeAttempt;
  const data=await currentAttempt.prepared.submit();
  if(stamp!==epoch)deny('WORK392_SESSION_CHANGED');
  if(!UUID.test(data?.id||'')||data.submitted!==true)
   deny('INTAKE_SAVE_NOT_VERIFIED');
  return Object.freeze({id:data.id,submitted:true,stage:'DEV_ONLY'});
 };
 const myIntakes=async()=>{
  await verify();
  const stamp=epoch,account=identity.id;
  const d=await workflow.myIntakes();
  consistent(stamp,account);
  if(!Array.isArray(d?.requests)||d.requests.some(x=>!UUID.test(x?.id||'')))
   deny('INTAKE_LIST_UNVERIFIED');
  return d.requests.map(x=>({id:x.id,submitted_at:x.submitted_at??null}));
 };
 const workerJobs=async()=>{
  await verify();
  const stamp=epoch,account=identity.id;
  const d=await workflow.workerJobs();
  consistent(stamp,account);
  if(!Array.isArray(d?.jobs)||d.jobs.length>100||
     d.jobs.some(x=>!UUID.test(x?.id||'')||!Number.isInteger(x.version)))
   deny('WORKER_LIST_UNVERIFIED');
  return d.jobs;
 };
 const details=async(id)=>{
  await verify();
  const stamp=epoch,account=identity.id;
  if(!UUID.test(id||''))deny('JOB_ID_INVALID');
  const data=await workflow.jobDetails(id);
  consistent(stamp,account);
  if(data?.job?.id!==id||!Number.isInteger(data.job.version)||
     !Array.isArray(data.quotes)||!Array.isArray(data.proposals))
   deny('WORKFLOW_DETAIL_UNVERIFIED');
  selected=data;
  return data;
 };
 const ensureDetails=async(id)=>{const v=await details(id);return v.job;};
 const command=async(id,action,data={},viewedVersion=null)=>{
  if(!UUID.test(id||'')||!Object.hasOwn(allowedStates,action))
   deny('WORKFLOW_ACTION_DENIED');
  if(customerDecisions.has(action)&&(!Number.isInteger(viewedVersion)||viewedVersion<0))deny('CUSTOMER_VIEW_REQUIRED');
  await verify();
  const payload=JSON.parse(JSON.stringify(data));
  const account=identity.id,stamp=epoch;
  const signature=JSON.stringify([account,id,action,payload,viewedVersion]);
  // Never interleave two different quote / booking commands under one UI
  // session. Identical double-clicks join one pending request.
  if(commandRunning){
   if(commandRunning.signature!==signature)
    deny('WORK392_COMMAND_ALREADY_IN_PROGRESS');
   return commandRunning.promise;
  }
  const pending=(async()=>{
   if(!commandAttempt||commandAttempt.signature!==signature){
    const job=await ensureDetails(id);
    if(stamp!==epoch||identity?.id!==account)
     deny('WORK392_SESSION_CHANGED');
    if(customerDecisions.has(action)&&job.version!==viewedVersion)deny('CUSTOMER_VIEW_STALE');
    if(!allowedStates[action].includes(job.state))
     deny('WORKFLOW_STATE_NOT_READY');
    commandAttempt={signature,version:job.version,
     prepared:workflow.prepareCommand(id,action,job.version,payload)};
   }
   const attempt=commandAttempt;
   // Failed network attempts retain the SAME prepared idempotency key.
   const response=await attempt.prepared.submit();
   if(stamp!==epoch||identity?.id!==account)
    deny('WORK392_SESSION_CHANGED');
   if(response?.id!==id||!Number.isInteger(response.version)||
     response.version<attempt.version)
    deny('WORKFLOW_COMMAND_NOT_VERIFIED');
   return Object.freeze({id:response.id,version:response.version,
    state:response.state??null,command:action,stage:'DEV_ONLY'});
  })();
  commandRunning={signature,promise:pending};
  try{return await pending;}
  finally{
   if(commandRunning?.promise===pending)commandRunning=null;
  }
 };
 const price=async(id)=>{
  await verify();
  const stamp=epoch,account=identity.id;
  if(!UUID.test(id||''))deny('JOB_ID_INVALID');
  const d=await workflow.pricePreflight(id);
  consistent(stamp,account);
  if(d?.job_id!==id||d?.platform_fee_rate_percent!==10||d?.real_pg_enabled!==false)
   deny('OFFICIAL_PRICE_NOT_VERIFIED');
  return d;
 };
 const acknowledgePrice=async(id)=>{
  await verify();
  const stamp=epoch,account=identity.id;
  const job=await ensureDetails(id);
  consistent(stamp,account);
  const p=await price(id);
  consistent(stamp,account);
  const n=p.official_repair_price_krw;
  // No invented rounding or unsupported composite-job tariff policy.
  if(p.official_price_release_verified!==true||
     typeof p.official_price_version!=='string'||!isInt(n)||n%10!==0)
   deny('OFFICIAL_TARIFF_RELEASE_OR_ROUNDING_PENDING');
  const signature=identity.id+'|'+id+'|'+job.version+'|'+p.official_price_version+'|'+n;
  if(!priceAttempt||priceAttempt.signature!==signature)
   priceAttempt={signature,prepared:workflow.prepareOfficialPriceAck(id,job.version,p.official_price_version,n,n/10)};
  const attempt=priceAttempt;
  const result=await attempt.prepared.submit();
  consistent(stamp,account);
  if(result?.acknowledged!==true||result.price_version!==p.official_price_version)
   deny('OFFICIAL_TARIFF_ACK_NOT_VERIFIED');
  return Object.freeze({acknowledged:true,price_version:result.price_version,
   platform_fee_krw:n/10,real_payment:false});
 };
 const bookings=async(role)=>{
  await verify();
  const stamp=epoch,account=identity.id;
  if(!['customer','worker'].includes(role))deny('ROLE_DENIED');
  const data=await workflow.bookings(role);
  consistent(stamp,account);
  if(!Array.isArray(data?.bookings)||data.bookings.some(x=>!UUID.test(x?.booking_id||'')))
   deny('BOOKINGS_UNVERIFIED');
  return data.bookings;
 };
 return Object.freeze({
  async signUp(args){
   clear();const stamp=epoch;
   const result=await workflow.signUp(args);
   if(stamp!==epoch)deny('WORK392_SESSION_CHANGED');
   return result;
  },
  async signIn(args){
   clear();const stamp=epoch;
   // One Auth sign-in and one verified Auth+DEV /me check. The UI must NOT
   // issue a redundant second /me request that could turn successful login
   // into an apparent failure when the second network request times out.
   const result=await workflow.signIn(args);
   if(stamp!==epoch)deny('WORK392_SESSION_CHANGED');
   let profile;
   try{profile=await verify();}
   catch(e){
    // Keep the exact signed account-mismatch error even though verify()
    // intentionally clears controller state (and increments the epoch).
    if(e?.message==='WORK391_IDENTITY_MISMATCH')throw e;
    if(stamp!==epoch)deny('WORK392_SESSION_CHANGED');
    // A valid password may have established an Auth session even when
    // the business API is temporarily unreachable. Never label it
    // invalid credentials, or enable private business actions.
    if(e?.message==='WORKFLOW_API_FAILED'||e?.message==='UPSTREAM_UNAVAILABLE'||
       e?.message==='RATE_LIMITED'||e instanceof TypeError)
     deny('WORK398_BUSINESS_PROFILE_UNAVAILABLE');
    throw e;
   }
   if(stamp!==epoch)deny('WORK392_SESSION_CHANGED');
   return Object.freeze({...result,profile});
  },
  status:verify,
  logout:async()=>{clear();const result=await auth.signOut();return {signed_out:true,remote_logout_verified:!result?.error};},
  intake,myIntakes,workerJobs,details,command,price,acknowledgePrice,bookings,
  isIntakeReady:()=>!!ready()
 });
}
