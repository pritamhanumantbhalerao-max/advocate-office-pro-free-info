(()=>{
"use strict";
const projectURL="https://bucwzyettrqfudcmmzlt.supabase.co";
const publishable="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const supabase=window.AOPCreateClient(projectURL,publishable,{auth:{storageKey:"aop-public-classic-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
window.officeSupabase=supabase;
window.blankOffice=()=>({invoices:[],clients:[],ecourtCases:[],dailyReceipts:[],officeExpenses:[],officeRegister:[],officeDocuments:[],invoiceSeq:{},settings:{}});
const $=id=>document.getElementById(id);
const msg=(id,t,error=false)=>{const x=$(id);if(x){x.textContent=t;x.classList.toggle("error",error);}};
async function call(body,bearer){
 const h={"Content-Type":"application/json","apikey":publishable};if(bearer)h.Authorization="Bearer "+bearer;
 const r=await fetch(projectURL+"/functions/v1/public-username-auth",{method:"POST",headers:h,body:JSON.stringify(body),cache:"no-store",referrerPolicy:"no-referrer"});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Login service unavailable. Try again.");return d;
}
async function verifiedSession(){
 const {data,error}=await supabase.auth.getSession();if(error||!data.session)return false;
 const q=await supabase.from("aop_phone_sessions").select("session_id").limit(1).maybeSingle();
 return !q.error&&!!q.data;
}
window.verifiedSession=verifiedSession;
window.usernameStatus=async()=>{const s=await supabase.auth.getSession();if(!s.data.session)throw Error("Sign in again.");return call({action:"status"},s.data.session.access_token);};
if($("authForm")){
 let mode="login",busy=false,receiptSession=false,convertToken=null;
 const setBusy=value=>{busy=value;$("submitButton").disabled=value;$("legacySubmit").disabled=value;$("loginMode").disabled=value;$("registerMode").disabled=value;};
 function setMode(m){
  if(busy)return;mode=m;msg("message","");
  const signup=m==="signup", recovery=m==="recover",convert=m==="convert", newPass=m!=="login";
  $("modes").hidden=convert||recovery;
  $("legacyDetails").hidden=convert||recovery;
  $("loginMode").setAttribute("aria-pressed",String(m==="login"));
  $("registerMode").setAttribute("aria-pressed",String(signup));
  $("formTitle").textContent=signup?"Create your free office":recovery?"Reset your password":convert?"Set your new username":"Sign in to your office";
  $("intro").textContent=signup?"Choose a username and password. No mobile number or OTP required.":recovery?"Use your saved recovery code to choose a new password.":convert?"Keep your existing office records. Choose a username and password for future logins.":"Enter your username and password. No mobile OTP or email needed.";
  $("password").autocomplete=newPass?"new-password":"current-password";
  $("password").type="password";$("togglePassword").textContent="Show";$("togglePassword").setAttribute("aria-label","Show password");$("togglePassword").setAttribute("aria-pressed","false");
  $("password").minLength=newPass?12:1;
  $("confirmBlock").hidden=!newPass;$("confirmPassword").required=newPass;
  $("recoveryBlock").hidden=!recovery;$("recoveryCode").required=recovery;
  $("forgot").hidden=m!=="login";$("cancel").hidden=!(recovery||convert);
  $("cancel").textContent=convert?"Continue to existing office":"Back to Sign In";
  $("submitButton").textContent=signup?"Create free account":recovery?"Reset password":convert?"Save username & password":"Sign In";
  $("password").value="";$("confirmPassword").value="";$("recoveryCode").value="";
 }
 $("loginMode").addEventListener("click",()=>setMode("login"));
 $("registerMode").addEventListener("click",()=>setMode("signup"));
 $("forgot").addEventListener("click",()=>setMode("recover"));
 $("cancel").addEventListener("click",()=>{if(mode==="convert"){location.replace("/office.html");}else setMode("login");});
 $("togglePassword").addEventListener("click",()=>{const show=$("password").type==="password";$("password").type=show?"text":"password";$("togglePassword").textContent=show?"Hide":"Show";$("togglePassword").setAttribute("aria-label",show?"Hide password":"Show password");$("togglePassword").setAttribute("aria-pressed",String(show));});
 async function establish(d){
  if(!d.access_token||!d.refresh_token)return false;
  const r=await supabase.auth.setSession({access_token:d.access_token,refresh_token:d.refresh_token});
  if(r.error||!await verifiedSession())return false;return true;
 }
 function showReceipt(code,hasSession){
  receiptSession=hasSession;$("authForm").hidden=true;$("modes").hidden=true;$("legacyDetails").hidden=true;$("recoveryReceipt").hidden=false;
  $("issuedCode").textContent=code.match(/.{1,5}/g).join("-");$("savedCode").checked=false;$("continueButton").disabled=true;
 }
 $("copyCode").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("issuedCode").textContent);msg("receiptMessage","Recovery code copied. Store it privately.");}catch{msg("receiptMessage","Select the code and copy it manually.");}});
 $("savedCode").addEventListener("change",()=>{$("continueButton").disabled=!$("savedCode").checked;});
 $("continueButton").addEventListener("click",()=>{if(!$("savedCode").checked)return;$("issuedCode").textContent="";if(receiptSession)location.replace("/office.html");else location.replace("/login.html");});
 $("authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  const username=$("username").value.trim().toLowerCase(),password=$("password").value;
  if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username)){msg("message","Username: 3–32 letters, numbers, dots, hyphens or underscores.",true);return;}
  if(mode!=="login"&&(password.length<12||new TextEncoder().encode(password).length>72)){msg("message","Choose a password of at least 12 characters, maximum 72 UTF-8 bytes.",true);return;}
  if(mode!=="login"&&password!==$("confirmPassword").value){msg("message","Passwords do not match.",true);return;}
  const body={action:mode,username,password};if(mode==="recover")body.recovery_code=$("recoveryCode").value;
  setBusy(true);msg("message",mode==="login"?"Signing in…":"Saving your account securely…");
  try{
   if(mode==="convert"){const r=await supabase.auth.getSession();convertToken=r.data.session?.access_token;if(!convertToken)throw Error("Your verified session expired. Sign in again.");}
   const d=await call(body,mode==="convert"?convertToken:undefined);
   $("password").value="";$("confirmPassword").value="";$("recoveryCode").value="";
   const ok=await establish(d);
   if(typeof d.recovery_code==="string"){showReceipt(d.recovery_code,ok);return;}
   if(!ok)throw Error("Could not establish session. Please sign in again.");
   location.replace("/office.html");
  }catch(err){msg("message",err.message||"Unable to sign in.",true);}
  finally{setBusy(false);}
 });
 $("legacyForm").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;setBusy(true);msg("legacyMessage","Verifying old account…");
  try{
   const d=await call({action:"legacy",email:$("legacyEmail").value.trim(),password:$("legacyPassword").value});
   $("legacyPassword").value="";
   if(!await establish(d))throw Error("Could not verify the old account.");
   $("legacyDetails").open=false;setBusy(false);setMode("convert");
  }catch(err){msg("legacyMessage",err.message||"Unable to verify old account.",true);}
  finally{setBusy(false);}
 });
 // Do not discard a current verified old account. Present conversion directly on next app launch.
 setBusy(true);
 (async()=>{try{
  if(await verifiedSession()){
   const status=await window.usernameStatus();setBusy(false);
   if(status.username){location.replace("/office.html");return;}
   setMode("convert");
  }
 }catch{msg("message","Could not check the saved session. You can sign in again.",true);}
 finally{setBusy(false);}})();
 if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
if($("callbackMessage")){history.replaceState(null,"","/phone-callback.html");msg("callbackMessage","Sign-in has changed. Return to the username and password login page.",true);}
})();
