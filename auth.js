"use strict";
const projectURL="https://bucwzyettrqfudcmmzlt.supabase.co";
const publishable="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const supabase=window.AOPCreateClient(projectURL,publishable,{auth:{storageKey:"aop-public-classic-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
window.officeSupabase=supabase;
const blankOffice=()=>({invoices:[],clients:[],ecourtCases:[],dailyReceipts:[],officeExpenses:[],officeRegister:[],officeDocuments:[],invoiceSeq:{},settings:{}});
const $=id=>document.getElementById(id);
const msg=(id,t,error=false)=>{const x=$(id);if(x){x.textContent=t;x.classList.toggle("error",error);}};
const challengeKey="aop-phone-challenge-v1";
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
async function beginPhone(legacyBearer){
 const verifier=randomHex();
 const d=await callOTP({action:"begin",verifier_hash:await hexHash(verifier),legacy:!!legacyBearer},legacyBearer);
 const url=new URL(d.url);
 if(url.origin!=="https://www.phone.email"||url.pathname!=="/auth/log-in"||typeof d.state!=="string")throw Error("Invalid verification destination.");
 sessionStorage.setItem(challengeKey,JSON.stringify({state:d.state,verifier,created:Date.now()}));
 location.assign(url.href);
}
if($("authForm")){
 let busy=false;
 function mode(signup){
  $("loginMode").setAttribute("aria-pressed",String(!signup));$("registerMode").setAttribute("aria-pressed",String(signup));
  $("formTitle").textContent=signup?"Create your free office":"Sign in with your mobile";
  $("submitButton").textContent=signup?"Create free account with OTP":"Continue with Mobile OTP";
  msg("message","");
 }
 $("loginMode").onclick=()=>mode(false);$("registerMode").onclick=()=>mode(true);
 $("authForm").onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$("submitButton").disabled=true;msg("message","Opening secure mobile verification…");
  try{await beginPhone(null);}catch(err){msg("message",err.message||"Please try again.",true);busy=false;$("submitButton").disabled=false;}
 };
 $("legacyForm").onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$("legacySubmit").disabled=true;msg("legacyMessage","Confirming your previous test account…");
  try{
   const r=await supabase.auth.signInWithPassword({email:$("legacyEmail").value.trim(),password:$("legacyPassword").value});
   $("legacyPassword").value="";
   if(r.error||!r.data.session)throw Error("Previous login could not be verified.");
   await beginPhone(r.data.session.access_token);
  }catch(err){msg("legacyMessage",err.message||"Please try again.",true);busy=false;$("legacySubmit").disabled=false;}
 };
 verifiedSession().then(ok=>{if(ok)location.replace("/office.html")}).catch(()=>{});
 if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
if($("callbackMessage")){
 (async()=>{
  const url=new URL(location.href);
  let state=url.searchParams.get("otp_state"),token=url.searchParams.get("access_token");
  // Some provider redirect flows append ?access_token rather than &access_token to a callback URL.
  if(state&&!token&&state.includes("?access_token=")){const i=state.indexOf("?access_token=");token=state.slice(i+14);state=state.slice(0,i);}
  history.replaceState(null,"","/phone-callback.html");
  let storage=null;
  try{storage=JSON.parse(sessionStorage.getItem(challengeKey)||"null");}catch{}
  sessionStorage.removeItem(challengeKey);
  if(!token||!state||!storage||state!==storage.state||Date.now()-storage.created>10*60*1000){
   msg("callbackMessage","Verification expired or was not started in this browser. Return to Sign In and request a new OTP.",true);return;
  }
  try{
   const data=await callOTP({action:"complete",state,verifier:storage.verifier,access_token:token});
   const r=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
   if(r.error||!await verifiedSession())throw Error("Verified session could not be established.");
   location.replace("/office.html");
  }catch(err){msg("callbackMessage",err.message||"Unable to verify your mobile. Please try again.",true);}
 })();
}
