(() => {
"use strict";
const projectURL="https://bucwzyettrqfudcmmzlt.supabase.co";
const publishable="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const supabase=window.AOPCreateClient(projectURL,publishable,{auth:{storageKey:"aop-public-classic-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
window.officeSupabase=supabase;
const blankOffice=()=>({invoices:[],clients:[],ecourtCases:[],dailyReceipts:[],officeExpenses:[],officeRegister:[],officeDocuments:[],invoiceSeq:{},settings:{}});
const $=id=>document.getElementById(id);
const msg=(id,t,error=false)=>{const x=$(id);if(x){x.textContent=t;x.classList.toggle("error",error);}};
const randomHex=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
const hexHash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
async function callOTP(body,bearer){
 const h={"Content-Type":"application/json","apikey":publishable};if(bearer)h.Authorization="Bearer "+bearer;
 const r=await fetch(projectURL+"/functions/v1/public-phone-otp",{method:"POST",headers:h,body:JSON.stringify(body),cache:"no-store",referrerPolicy:"no-referrer"});
 const d=await r.json();
 if(!r.ok)throw Error(d.error||"Mobile verification could not be completed.");
 return d;
}
async function verifiedSession(){
 const {data,error}=await supabase.auth.getSession();
 if(error||!data.session)return false;
 const q=await supabase.from("aop_phone_sessions").select("session_id").limit(1).maybeSingle();
 return !q.error&&!!q.data;
}
if($("authForm")){
 let busy=false,pending=null, timer=null;
 const mobile=v=>{const n=String(v).replace(/\D/g,"");return /^[6-9]\d{9}$/.test(n)?"+91"+n:null;};
 const buttons=() => {$("submitButton").disabled=busy||!!pending;$("legacySubmit").disabled=busy||!!pending;$("verifyButton").disabled=busy;};
 function mode(signup){
  if(busy||pending)return;
  $("loginMode").setAttribute("aria-pressed",String(!signup));$("registerMode").setAttribute("aria-pressed",String(signup));
  $("formTitle").textContent=signup?"Create your free office":"Sign in with your mobile";
  $("submitButton").textContent=signup?"Send OTP to create account":"Send OTP";
  msg("message","");
 }
 function clearPending(){
  clearInterval(timer);timer=null;pending=null;$("otpForm").hidden=true;$("otpCode").value="";
  $("authForm").hidden=false;$("mobile").disabled=false;buttons();
 }
 function showOTP(d,verifier,phone){
  pending={state:d.state,verifier,phone,expires:Date.now()+Math.min(d.expires_in||180,180)*1000};
  $("authForm").hidden=true;$("otpForm").hidden=false;
  $("otpDestination").textContent="SMS sent to +91 •••••• "+phone.slice(-4)+".";
  $("otpCode").focus();msg("otpMessage","");buttons();
  timer=setInterval(()=>{
   if(!pending)return;
   const n=Math.max(0,Math.ceil((pending.expires-Date.now())/1000));
   $("otpTimer").textContent=n?"Code expires in "+Math.floor(n/60)+":"+String(n%60).padStart(2,"0"):"OTP expired. Request a new code.";
   if(!n&&!busy){clearPending();msg("message","OTP expired. Please request a new one.",true);}
  },1000);
 }
 async function beginPhone(phone,legacyBearer,messageId){
  if(!phone)throw Error("Enter a valid 10-digit Indian mobile number.");
  const verifier=randomHex();
  const d=await callOTP({action:"begin",phone,verifier_hash:await hexHash(verifier),legacy:!!legacyBearer},legacyBearer);
  if(typeof d.state!=="string")throw Error("Could not start verification.");
  msg(messageId,"");showOTP(d,verifier,phone);
 }
 $("loginMode").onclick=()=>mode(false);$("registerMode").onclick=()=>mode(true);
 $("authForm").onsubmit=async e=>{
  e.preventDefault();if(busy||pending)return;busy=true;buttons();msg("message","Sending SMS OTP…");
  try{await beginPhone(mobile($("mobile").value),null,"message");}
  catch(err){msg("message",err.message||"Unable to send OTP. Try again.",true);}
  finally{busy=false;buttons();}
 };
 $("otpForm").onsubmit=async e=>{
  e.preventDefault();if(busy||!pending)return;
  const p=pending,code=$("otpCode").value.trim();
  if(!/^\d{6}$/.test(code)){msg("otpMessage","Enter the six-digit OTP.",true);return;}
  if(Date.now()>p.expires){clearPending();msg("message","OTP expired. Request a new code.",true);return;}
  busy=true;buttons();msg("otpMessage","Verifying mobile…");
  try{
   const data=await callOTP({action:"complete",state:p.state,verifier:p.verifier,phone:p.phone,code});
   const r=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
   if(r.error||!await verifiedSession())throw Error("Verified session could not be established.");
   $("otpCode").value="";msg("otpMessage","Mobile verified. Opening your office…");location.replace("/login.html?convert=1");
  }catch(err){$("otpCode").value="";msg("otpMessage",err.message||"OTP verification failed.",true);}
  finally{busy=false;buttons();}
 };
 $("changeMobile").onclick=()=>{if(!busy){clearPending();msg("message","Enter your number again to request another OTP. Wait at least one minute between requests.");}};
 $("legacyForm").onsubmit=async e=>{
  e.preventDefault();if(busy||pending)return;busy=true;buttons();msg("legacyMessage","Confirming previous test account…");
  try{
   const phone=mobile($("legacyMobile").value);
   if(!phone)throw Error("Enter a valid 10-digit Indian mobile number.");
   const r=await supabase.auth.signInWithPassword({email:$("legacyEmail").value.trim(),password:$("legacyPassword").value});
   $("legacyPassword").value="";
   if(r.error||!r.data.session)throw Error("Previous login could not be verified.");
   await beginPhone(phone,r.data.session.access_token,"legacyMessage");$("legacyDetails").open=false;
  }catch(err){msg("legacyMessage",err.message||"Unable to link mobile.",true);}
  finally{busy=false;buttons();}
 };
 verifiedSession().then(ok=>{if(ok)location.replace("/login.html?convert=1")}).catch(()=>{});
 if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
if($("callbackMessage")){
 history.replaceState(null,"","/phone-callback.html");
 msg("callbackMessage","The login method has changed. Return to Sign In and enter your mobile number.",true);
}

window.verifiedSession=verifiedSession;
window.blankOffice=blankOffice;
})();

