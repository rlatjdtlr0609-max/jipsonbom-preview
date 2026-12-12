// WORK391 browser-only Supabase Auth transport: keeps credentials and sessions
// in JS memory, reuses existing WORK376 authentication and workflow rules.
// Session data stays in memory.
import {WORK391_SUPABASE_ORIGIN,WORK391_PUBLISHABLE_KEY} from './dev-public-config.mjs';

import {confirmedMobileMatches} from '../work376/auth-client.mjs?v=work407';

const WORK407_CONFIRM_EMAIL='https://rlatjdtlr0609-max.github.io/jipsonbom-preview/confirm-email.html';
const wait=()=>AbortSignal.timeout(12000);
const validJwt=t=>typeof t==='string'&&/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/.test(t);
const validRefresh=t=>typeof t==='string'&&t.length>=12&&t.length<=4096;
const validUser=x=>x&&typeof x.id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x.id);
const asError=()=>({message:'SUPABASE_AUTH_UNAVAILABLE'});
export function createWork391Auth({
 origin=WORK391_SUPABASE_ORIGIN,publishableKey=WORK391_PUBLISHABLE_KEY,
 transport=fetch,now=Date.now
}={}){
 if(origin!==WORK391_SUPABASE_ORIGIN||!/^sb_publishable_[a-zA-Z0-9_-]{20,200}$/.test(publishableKey)||
    typeof transport!=='function')throw Error('DEV_AUTH_CONFIG_DENIED');
 let current=null,revision=0,refreshPromise=null;
 const clear=()=>{revision++;current=null;refreshPromise=null;};
 const sessionOf=data=>{
  if(!validJwt(data?.access_token)||!validRefresh(data?.refresh_token)||
    !validUser(data?.user)||!Number.isFinite(data?.expires_in)||data.expires_in<=0)
   return null;
  return {access_token:data.access_token,refresh_token:data.refresh_token,
   expires_at:Math.floor(now()/1000)+data.expires_in,user:{id:data.user.id}};
 };
 const request=async(path,{method='GET',payload,access}={})=>{
  const headers={apikey:publishableKey,'content-type':'application/json'};
  if(access)headers.authorization='Bearer '+access;
  try{
   const resp=await transport(origin+'/auth/v1'+path,{
    method,headers,redirect:'error',credentials:'omit',cache:'no-store',
    referrerPolicy:'no-referrer',signal:wait(),
    ...(payload===undefined?{}:{body:JSON.stringify(payload)})
   });
   const data=await resp.json().catch(()=>null);
   // GoTrue /logout commonly returns HTTP 204 with no JSON body.
   if(path==='/logout'&&method==='POST'&&resp.ok)
    return {data:{ok:true},error:null,status:resp.status};
   if(!resp.ok||!data||typeof data!=='object'){
    // Forward only a recognized provider code. Response text can contain private details.
    const code=data?.error_code??data?.code;
    const credentialRejection=path==='/token?grant_type=password' &&
     [400,401,403,422].includes(resp.status) && code==='invalid_credentials';
    const signup=path.startsWith('/signup?')&&method==='POST';
    const signupCode=signup&&(['email_address_not_authorized','over_email_send_rate_limit','email_rate_limit_exceeded','over_request_rate_limit'].includes(code)?code:resp.status===429?'over_email_send_rate_limit':null);
    return {data:null,error:credentialRejection?{code:'invalid_credentials'}:signupCode?{code:signupCode}:asError(),status:resp.status};
   }
   return {data,error:null,status:resp.status};
  }catch{
   return {data:null,error:asError(),status:0};
  }
 };
 const auth={
  async signUp({email,password}={}){
   // An unconfirmed signup must never inherit a previous user's session.
   clear();
   const attempt=revision;
   // Email confirmation may be triggered ONLY by the explicit browser form.
   const res=await request('/signup?redirect_to='+encodeURIComponent(WORK407_CONFIRM_EMAIL),{method:'POST',payload:{email,password}});
   // GoTrue returns a bare User while email confirmation is pending, or a
   // flat token response on immediate login. Keep SDK-shaped fixtures compatible.
   const data=res.data;
   const user=data?.user??data;
   if(revision!==attempt)return {data:null,error:asError()};
   if(res.error)return {data:null,error:res.error};
   if(!validUser(user))return {data:null,error:asError()};
   const issued=data.session??(Object.hasOwn(data,'access_token')?data:null);
   const newSession=issued?sessionOf(issued):null;
   if(issued && (!newSession||newSession.user.id!==user.id))return {data:null,error:asError()};
   if(newSession){revision++;current=newSession;}
   return {data:{user:{id:user.id},session:newSession},error:null};
  },
  async signInWithPassword({email,password}={}){
   // A failed re-login must NOT leave the prior account authenticated.
   // A later response must NOT resurrect a session after logout/retry.
   clear();
   const attempt=revision;
   const res=await request('/token?grant_type=password',{method:'POST',payload:{email,password}});
   const s=sessionOf(res.data);
   if(revision!==attempt)return {data:null,error:asError()};
   if(res.error||!s)return {data:null,error:{...res.error,status:res.status}};
   revision++;current=s;
   return {data:{session:s,user:{id:s.user.id}},error:null};
  },
  async getSession(){
   if(!current)return {data:{session:null},error:null};
   if(current.expires_at>Math.floor(now()/1000)+30)
    return {data:{session:current},error:null};
   if(!refreshPromise){
    const snapshot=current,version=revision;
    refreshPromise=(async()=>{
     const response=await request('/token?grant_type=refresh_token',{
      method:'POST',payload:{refresh_token:snapshot.refresh_token}});
     if(version!==revision)return null;
     const updated=sessionOf(response.data);
     if(response.error||!updated||updated.user.id!==snapshot.user.id){clear();return null;}
     revision++;current=updated;return updated;
    })().finally(()=>{refreshPromise=null;});
   }
   const fresh=await refreshPromise;
   return fresh?{data:{session:fresh},error:null}
    :{data:{session:null},error:asError()};
  },
  async getUser(){
   const state=await auth.getSession();
   if(!state.data.session)return {data:{user:null},error:asError()};
   const snapshot=state.data.session,version=revision;
   const res=await request('/user',{access:snapshot.access_token});
   if(version!==revision)return {data:{user:null},error:asError()};
   if(res.error||!validUser(res.data)||res.data.id!==snapshot.user.id){
    clear();return {data:{user:null},error:asError()};
   }
   return {data:{user:res.data},error:null};
  },
  // Real Supabase phone-change path: updateUser requests an OTP to the
  // signed-in user's new number. WORK376 has separate explicit SMS approval
  // and user-initiated gates; never call this from page load or a timer.
  async updateUser({phone}={}){
   if(typeof phone!=='string'||!/^\+8210[0-9]{8}$/.test(phone))
    return {data:null,error:asError()};
   const before=await auth.getSession();
   const session=before.data?.session;
   if(before.error||!session)return {data:null,error:asError()};
   const version=revision;
   const response=await request('/user',{
    method:'PUT',payload:{phone},access:session.access_token
   });
   if(version!==revision||response.error)return {data:null,error:asError()};
   const user=response.data?.user??response.data;
   if(!validUser(user)||user.id!==session.user.id)
    return {data:null,error:asError()};
   return {data:{user},error:null};
  },
  // OTP supplied by the user directly. For phone_change GoTrue may return a
  // new session; validate its user ID before adopting it. A verified
  // server-side /user response is still required; never infer verification
  // merely because a 2xx OTP response arrived.
  async verifyOtp({phone,token,type}={}){
   if(type!=='phone_change'||typeof phone!=='string'||
      !/^\+8210[0-9]{8}$/.test(phone)||
      typeof token!=='string'||!/^[0-9]{6}$/.test(token))
    return {data:null,error:asError()};
   const before=await auth.getSession();
   const session=before.data?.session;
   if(before.error||!session)return {data:null,error:asError()};
   const version=revision,account=session.user.id;
   const response=await request('/verify',{
    method:'POST',payload:{phone,token,type},access:session.access_token
   });
   if(version!==revision||response.error)return {data:null,error:asError()};
   const user=response.data?.user??response.data;
   if(validUser(user)&&user.id!==account){
    clear();return {data:null,error:asError()};
   }
   const next=sessionOf(response.data?.session??response.data);
   if(next){
    if(next.user.id!==account){clear();return {data:null,error:asError()};}
    revision++;current=next;
   }
   const fresh=await auth.getUser();
   if(fresh.error||fresh.data?.user?.id!==account||
      !confirmedMobileMatches(fresh.data.user,phone))
    return {data:null,error:asError()};
   return {data:{user:fresh.data.user},error:null};
  },
  async signOut(){
   const session=current;
   clear();
   const remote=session?await request('/logout',{method:'POST',access:session.access_token}):{error:null};
   return {error:remote.error};
  },
  // Tests and explicit account changes may invalidate the in-memory session.
  reset:clear
 };
 return Object.freeze({auth});
}
