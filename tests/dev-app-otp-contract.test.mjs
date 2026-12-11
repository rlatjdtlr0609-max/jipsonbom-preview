import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const source=path=>readFile(new URL('../dev-app/'+path,import.meta.url),'utf8');
test('DEV phone OTP UI exists but remains disabled without approved provider',async()=>{
 const html=await source('index.html');
 assert.match(html,/id="phone-otp-fields" disabled/);
 assert.match(html,/id="phone-otp-request-form"/);
 assert.match(html,/id="phone-otp-confirm-form"/);
 assert.match(html,/id="phone-otp-message"/);
 assert.match(html,/인증 없이 회원접수를 허용하지 않습니다/);
 assert.match(html,/<form id="signup-form" aria-disabled="true"><fieldset disabled>/);
 assert.match(html,/form-action 'none'/);
});
test('DEV phone OTP can only be sent after immutable approved gate and explicit click',async()=>{
 const script=await source('work391-dev.js');
 assert.match(script,/const WORK396_PHONE_OTP_CONFIGURED=false;/);
 assert.match(script,/phoneOtpEnabled:WORK396_PHONE_OTP_CONFIGURED/);
 assert.match(script,/if\(!WORK396_PHONE_OTP_CONFIGURED\)/);
 assert.match(script,/requestPhoneVerification\(\{phone,userInitiated:true\}\)/);
 assert.match(script,/confirmPhoneVerification\(\{phone,otp\}\)/);
 assert.match(script,/phone-otp-request-form'\)\.addEventListener\('submit'/);
 assert.doesNotMatch(script,/phone_confirmed_at\s*=/);
});
test('browser adapter verifies original Supabase server identity after OTP',async()=>{
 const adapter=await source('work391/dev-auth-rest.mjs');
 assert.match(adapter,/async updateUser\(\{phone\}/);
 assert.match(adapter,/async verifyOtp\(\{phone,token,type\}/);
 assert.match(adapter,/type!=='phone_change'/);
 assert.match(adapter,/confirmedMobileMatches\(fresh\.data\.user,phone\)/);
 const verification=await source('work376/auth-client.mjs');
 assert.match(verification,/export function confirmedMobileMatches/);
 assert.match(verification,/user\.phone===e164\.slice\(1\)/);
 assert.match(adapter,/user\.id!==account/);
 assert.doesNotMatch(adapter,/localStorage\.setItem|sessionStorage\.setItem|service_role|sb_secret_/);
});
