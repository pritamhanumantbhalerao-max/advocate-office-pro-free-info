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
 let busy=false,pending=null,popup=null,monitor=null;
 function reset(messageId,message,error=false){
  clearInterval(monitor);monitor=null;pending=null;busy=false;
  if(popup){try{popup.close()}catch{}popup=null;}
  $("submitButton").disabled=false;$("legacySubmit").disabled=false;
  msg(messageId,message,error);
 }
 function startPopup(messageId){
  popup=window.open("about:blank","peLoginWindow","width=500,height=560");
  if(!popup){reset(messageId,"Please allow the secure mobile verification popup and try again.",true);return false;}
  busy=true;$("submitButton").disabled=true;$("legacySubmit").disabled=true;
  msg(messageId,"Opening secure mobile verification…");
  return true;
 }
 async function beginPhone(legacyBearer,messageId){
  const verifier=randomHex();
  const d=await callOTP({action:"begin",verifier_hash:await hexHash(verifier),legacy:!!legacyBearer},legacyBearer);
  const url=new URL(d.url);
  if(url.origin!=="https://auth.phone.email"||url.pathname!=="/log-in"||typeof d.state!=="string")throw Error("Invalid verification destination.");
  if(!popup||popup.closed)throw Error("Verification window closed. Please try again.");
  pending={state:d.state,verifier,created:Date.now(),popup,messageId};
  popup.location.href=url.href;
  msg(messageId,"Complete mobile OTP verification in the secure window.");
  monitor=setInterval(()=>{
   if(pending&&(Date.now()-pending.created>10*60*1000||pending.popup.closed)){
    reset(pending.messageId,"Verification window closed or expired. Please try again.",true);
   }
  },1500);
 }
 window.addEventListener("message",async e=>{
  if(!pending||e.origin!=="https://auth.phone.email"||e.source!==pending.popup||String(e.data?.flag_phone)!=="1"||typeof e.data.user_json_url!=="string")return;
  const p=pending;pending=null;clearInterval(monitor);
  if(Date.now()-p.created>10*60*1000){reset(p.messageId,"Verification expired. Please try again.",true);return;}
  msg(p.messageId,"Confirming your secure office session…");
  try{
   const data=await callOTP({action:"complete",state:p.state,verifier:p.verifier,user_json_url:e.data.user_json_url});
   const r=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
   if(r.error||!await verifiedSession())throw Error("Verified session could not be established.");
   reset(p.messageId,"Mobile verified. Opening your office…");
   location.replace("/office.html");
  }catch(err){reset(p.messageId,err.message||"Mobile verification could not be completed. Please try again.",true);}
 });
 function mode(signup){
  if(busy)return;
  $("loginMode").setAttribute("aria-pressed",String(!signup));$("registerMode").setAttribute("aria-pressed",String(signup));
  $("formTitle").textContent=signup?"Create your free office":"Sign in with your mobile";
  $("submitButton").textContent=signup?"Create free account with OTP":"Continue with Mobile OTP";
  msg("message","");
 }
 $("loginMode").onclick=()=>mode(false);$("registerMode").onclick=()=>mode(true);
 $("authForm").onsubmit=async e=>{e.preventDefault();if(busy||!startPopup("message"))return;
  try{await beginPhone(null,"message");}catch(err){reset("message",err.message||"Please try again.",true);}
 };
 $("legacyForm").onsubmit=async e=>{e.preventDefault();if(busy||!startPopup("legacyMessage"))return;
  msg("legacyMessage","Confirming your previous test account…");
  try{
   const r=await supabase.auth.signInWithPassword({email:$("legacyEmail").value.trim(),password:$("legacyPassword").value});
   $("legacyPassword").value="";
   if(r.error||!r.data.session)throw Error("Previous login could not be verified.");
   await beginPhone(r.data.session.access_token,"legacyMessage");
  }catch(err){reset("legacyMessage",err.message||"Please try again.",true);}
 };
 verifiedSession().then(ok=>{if(ok)location.replace("/office.html")}).catch(()=>{});
 if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
if($("callbackMessage")){
 history.replaceState(null,"","/phone-callback.html");
 msg("callbackMessage","This verification method has changed. Return to Sign In to request a new mobile OTP.",true);
}
