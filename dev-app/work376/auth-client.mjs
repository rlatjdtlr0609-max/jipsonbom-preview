// WORK376-A: browser/client Supabase Auth adapter.
// User credentials go directly to Supabase Auth, NEVER through a repair intake,
// quote, booking or cash Edge Function. Only invoked on user-submitted forms.
const emailPattern=/^[^\s@]{1,64}@[^\s@]{1,180}\.[A-Za-z]{2,24}$/;
export async function registerMember({auth,email,password}={}){
 if(!auth||typeof auth.signUp!=='function')throw Error('AUTH_CLIENT_REQUIRED');
 if(typeof email!=='string'||email.length>254||!emailPattern.test(email.trim()))
  throw Error('EMAIL_INVALID');
 if(typeof password!=='string'||password.length<10||password.length>128)
  throw Error('PASSWORD_POLICY_REQUIRED');
 const response=await auth.signUp({email:email.trim().toLowerCase(),password});
 if(response?.error?.code==='email_address_not_authorized')throw Error('SIGNUP_EMAIL_NOT_ALLOWED');
 if(['over_email_send_rate_limit','email_rate_limit_exceeded','over_request_rate_limit'].includes(response?.error?.code))throw Error('SIGNUP_EMAIL_RATE_LIMITED');
 if(response?.error)throw Error('SIGNUP_REJECTED');
 if(!response?.data?.user?.id)throw Error('SIGNUP_NOT_CONFIRMED_BY_PROVIDER');
 return Object.freeze({
  user_id:response.data.user.id,
  email_confirmation_required:!response.data.session,
  authenticated:!!response.data.session,
  next_step:response.data.session?'VERIFY_PHONE_BEFORE_REPAIR_INTAKE':'CONFIRM_EMAIL_FIRST'
 });
}
export async function signInMember({auth,email,password}={}){
 if(!auth||typeof auth.signInWithPassword!=='function')throw Error('AUTH_CLIENT_REQUIRED');
 if(typeof email!=='string'||!emailPattern.test(email.trim())||typeof password!=='string'||!password)
  throw Error('CREDENTIALS_REQUIRED');
 const r=await auth.signInWithPassword({email:email.trim().toLowerCase(),password});
 if(r?.error){
  if(r.error.status===429)throw Error('LOGIN_RATE_LIMITED');
  if(r.error.status===0)throw Error('LOGIN_NETWORK_ERROR');
  if(r.error.code==='invalid_credentials')throw Error('LOGIN_FAILED');
  throw Error('SUPABASE_AUTH_UNAVAILABLE');
 }
 if(!r?.data?.session?.access_token||!r?.data?.user?.id)throw Error('SUPABASE_AUTH_UNAVAILABLE');
 // Supabase Auth owns and refreshes the session. The workflow SDK obtains it
 // directly when needed; returning a second copy invites accidental logging.
 return Object.freeze({authenticated:true,user_id:r.data.user.id});
}

// WORK377: email confirmation does not imply that the customer's phone has
// been verified. Only the signed-in user's explicit request can trigger SMS.
// Phone sign-in/OTP requires an independently configured Supabase SMS provider.
export function normalizeKoreanMobile(phone){
 if(typeof phone!=='string')throw Error('PHONE_INVALID');
 const normalized=phone.replace(/[ -]/g,'');
 if(/^010[0-9]{8}$/.test(normalized))return '+82'+normalized.slice(1);
 if(/^\+8210[0-9]{8}$/.test(normalized))return normalized;
 throw Error('PHONE_INVALID');
}
// GoTrue stores international phone digits without the leading plus.
export function confirmedMobileMatches(user,e164){
 return typeof e164==='string' && /^\+8210[0-9]{8}$/.test(e164) &&
  !!user?.phone_confirmed_at && (user.phone===e164 || user.phone===e164.slice(1));
}
export async function requestPhoneVerification({
 auth,phone,userInitiated=false,smsConfigured=false
}={}){
 if(smsConfigured!==true)throw Error('PHONE_OTP_PROVIDER_NOT_CONFIGURED');
 if(userInitiated!==true)throw Error('PHONE_OTP_EXPLICIT_CONSENT_REQUIRED');
 if(typeof auth?.updateUser!=='function'||typeof auth?.getUser!=='function')
  throw Error('AUTH_CLIENT_REQUIRED');
 const e164=normalizeKoreanMobile(phone);
 const me=await auth.getUser();
 if(me?.error||!me?.data?.user?.id)throw Error('LOGIN_REQUIRED');
 const sent=await auth.updateUser({phone:e164});
 if(sent?.error)throw Error('PHONE_OTP_REQUEST_FAILED');
 // Supabase Auth sends an OTP to the new number. Do not claim verification.
 return Object.freeze({status:'PHONE_OTP_REQUESTED',verified:false});
}
export async function confirmPhoneVerification({
 auth,phone,otp,smsConfigured=false
}={}){
 if(smsConfigured!==true)throw Error('PHONE_OTP_PROVIDER_NOT_CONFIGURED');
 if(typeof auth?.verifyOtp!=='function'||typeof auth?.getUser!=='function')
  throw Error('AUTH_CLIENT_REQUIRED');
 const e164=normalizeKoreanMobile(phone);
 if(typeof otp!=='string'||!/^[0-9]{6}$/.test(otp))
  throw Error('PHONE_OTP_INVALID');
 const result=await auth.verifyOtp({phone:e164,token:otp,type:'phone_change'});
 if(result?.error)throw Error('PHONE_OTP_VERIFICATION_FAILED');
 const fresh=await auth.getUser();
 const user=fresh?.data?.user;
 if(fresh?.error||!user?.id||!confirmedMobileMatches(user,e164))throw Error('PHONE_OTP_VERIFICATION_NOT_CONFIRMED');
 return Object.freeze({verified:true,status:'PHONE_VERIFIED'});
}
