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
if($("authForm")&&!window.officeResumePending){
 let mode="login",busy=false;const rememberedKey="advpro-remembered-username-v1",remember=$("v6RememberUsername"),rememberWrap=$("v6RememberWrap");
 if(remember){try{const value=localStorage.getItem(rememberedKey);if(value&&/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(value)){remember.checked=true;$("username").value=value}}catch{}remember.addEventListener("change",()=>{if(!remember.checked){try{localStorage.removeItem(rememberedKey)}catch{}}});}
 const ui=(id,t)=>{const el=$(id);delete el.dataset.aopUi;delete el.dataset.aopRendered;el.textContent=t;window.AOPL10n?.mark(el,t);};
 const setBusy=value=>{busy=value;for(const id of ["submitButton","legacySubmit","loginMode","registerMode"])$(id).disabled=value;};
 function setMode(m){
  if(busy)return;mode=m;msg("message","");const signup=m==="signup",convert=m==="convert";
  if(rememberWrap)rememberWrap.hidden=m!=="login";$("modes").hidden=convert;$("legacyDetails").hidden=m!=="login";$("loginMode").setAttribute("aria-pressed",String(m==="login"));$("registerMode").setAttribute("aria-pressed",String(signup));
  ui("formTitle",signup?"Create your free office":convert?"Set your new username":"Sign in to your office");
  ui("intro",signup?"Create an account with your username, password and mobile number. No OTP or email verification.":convert?"Keep your existing office records. Choose a username and password for future logins.":"Enter your username and password. No login OTP.");
  $("signupMobileBlock").hidden=!signup;$("signupRecoveryHint").hidden=!signup;$("signupMobile").required=signup;$("usernameBlock").hidden=false;$("username").required=true;$("passwordBlock").hidden=false;$("password").required=true;
  $("password").autocomplete=signup||convert?"new-password":"current-password";$("password").type="password";ui("togglePassword","Show");$("togglePassword").setAttribute("aria-label","Show password");$("togglePassword").setAttribute("aria-pressed","false");$("password").minLength=signup||convert?12:1;$("password").placeholder=signup||convert?"At least 12 characters":"Enter password";
  $("confirmBlock").hidden=!convert;$("confirmPassword").required=convert;$("forgot").hidden=m!=="login";$("cancel").hidden=!convert;ui("cancel","Continue to existing office");
  ui("submitButton",signup?"Create free account":convert?"Save username & password":"Sign In");$("password").value="";$("confirmPassword").value="";
 }
 $("loginMode").addEventListener("click",()=>setMode("login"));
 $("registerMode").addEventListener("click",()=>setMode("signup"));
 $("forgot").addEventListener("click",()=>location.assign("/email-login.html?mode=reset"));
 $("cancel").addEventListener("click",()=>location.replace("/office.html"));
 $("togglePassword").addEventListener("click",()=>{const show=$("password").type==="password";$("password").type=show?"text":"password";ui("togglePassword",show?"Hide":"Show");$("togglePassword").setAttribute("aria-label",show?"Hide password":"Show password");$("togglePassword").setAttribute("aria-pressed",String(show));});
 async function establish(d){if(!d.access_token||!d.refresh_token)return false;const r=await supabase.auth.setSession({access_token:d.access_token,refresh_token:d.refresh_token});return !r.error&&await verifiedSession();}
 $("authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  const username=$("username").value.trim().toLowerCase(),password=$("password").value;
  if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username)){msg("message","Username: 3–32 letters, numbers, dots, hyphens or underscores.",true);return;}
  if(mode!=="login"&&(password.length<12||new TextEncoder().encode(password).length>72)){msg("message","Choose a password of at least 12 characters and at most 72 UTF-8 bytes.",true);return;}
  if(mode==="convert"&&password!==$("confirmPassword").value){msg("message","Passwords do not match.",true);return;}
  const mobile=mode==="signup"?$("signupMobile").value.trim():undefined;
  if(mode==="signup"){const n=mobile.replace(/[\s()-]/g,"");if(!(/^[6-9]\d{9}$/.test(n)||/^\+91[6-9]\d{9}$/.test(n)||(/^\+[1-9]\d{7,14}$/.test(n)&&!n.startsWith("+91")))){msg("message","Enter a valid mobile number (10 digits in India or international format).",true);return;}}
  setBusy(true);msg("message",mode==="login"?"Signing in…":"Saving your account securely…");
  try{
   let token;if(mode==="convert"){const r=await supabase.auth.getSession();token=r.data.session?.access_token;if(!token)throw Error("Your verified session expired. Sign in again.");}
   const d=await call({action:mode,username,password,...(mode==="signup"?{mobile}:{})},token);$("password").value="";$("confirmPassword").value="";
   if(!await establish(d)){if(mode==="signup"&&d.created){setBusy(false);setMode("login");msg("message","Account created. Sign in using your username and password.");return;}throw Error("Could not establish session. Please sign in again.");}
   if(mode==="login"&&remember){try{if(remember.checked)localStorage.setItem(rememberedKey,username);else localStorage.removeItem(rememberedKey)}catch{}}location.replace(mode==="convert"?"/email-login.html?mode=link":"/office.html");
  }catch(err){msg("message",err.message||"Unable to sign in.",true);}finally{setBusy(false);}
 });
 $("legacyForm").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;setBusy(true);msg("legacyMessage","Verifying old account…");try{const d=await call({action:"legacy",email:$("legacyEmail").value.trim(),password:$("legacyPassword").value});$("legacyPassword").value="";if(!await establish(d))throw Error("Could not verify the old account.");$("legacyDetails").open=false;setBusy(false);setMode("convert");}catch(err){msg("legacyMessage",err.message||"Unable to verify old account.",true);}finally{setBusy(false);}
 });
 setMode(new URLSearchParams(location.search).get("mode")==="signup"?"signup":"login");setBusy(true);
 (async()=>{
  const finish=window.endOfficeResume;
  let timer,opening=false;
  try{
   if(new URLSearchParams(location.search).get("mode")==="reauth")return;
   const check=async()=>await verifiedSession()?await window.usernameStatus():null;
   const status=finish?await Promise.race([check(),new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error("Session check timed out")),12000);
   })]):await check();
   if(status?.username){
    location.replace("/office.html");
    opening=true;
    return;
   }
   if(status){setBusy(false);setMode("convert");}
  }catch{msg("message","Could not check the saved session. You can sign in again.",true);}
  finally{
   clearTimeout(timer);
   setBusy(false);
   if(!opening)finish?.();
  }
 })();
 if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
if($("callbackMessage")){history.replaceState(null,"","/phone-callback.html");msg("callbackMessage","Sign-in has changed. Return to the username and password login page.",true);}
})();
