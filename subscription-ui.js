(()=>{
"use strict";
const card=document.getElementById("aopSubscription");if(!card)return;
const $=id=>document.getElementById(id);
const endpoint="https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/office-subscriptions";
const key="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const date=v=>{if(!v||!Number.isFinite(Date.parse(v)))return "";return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(v))};
const remainingDays=(end,now=Date.now())=>{const expiry=Date.parse(end||"");return Number.isFinite(expiry)?Math.max(0,Math.ceil((expiry-now)/86400000)):null;};
function describeSubscription(s){
 const defaults={title:"Status unavailable / स्थिती उपलब्ध नाही",detail:"Refresh to check your account. / पुन्हा तपासा."};
 if(!s||typeof s.status!=="string")return defaults;
 if(s.status==="lifetime_free")return {title:"Lifetime Free · ₹0 / कायम मोफत",detail:"No subscription fee required for this account. / या खात्यासाठी सदस्यत्व शुल्क नाही."};
 if(s.status==="prelaunch_free")return {title:"Free access / मोफत प्रवेश",detail:"Billing has not launched. Your trial has not started. / बिलिंग सुरू झालेले नाही. ट्रायल सुरू झालेली नाही."};
 if(s.status==="trial"){const days=remainingDays(s.trial_end);return {title:days===null?"Free Trial / मोफत ट्रायल":`${days} trial ${days===1?"day":"days"} left / ${days} दिवस शिल्लक`,detail:date(s.trial_end)?"Trial ends "+date(s.trial_end)+" · ₹299/month including GST after trial / ट्रायलनंतर ₹299 प्रतिमाह":"Trial end date unavailable / समाप्ती दिनांक उपलब्ध नाही"};}
 if(s.status==="paid")return {title:"Subscription active / सदस्यत्व सक्रिय",detail:date(s.paid_through)?"Paid through "+date(s.paid_through)+" / शुल्क भरलेली अंतिम तारीख":"Paid period unavailable / कालावधी उपलब्ध नाही"};
 if(s.status==="expired")return {title:"Trial or subscription expired / कालावधी समाप्त",detail:"Office access resumes after payment verification. Your saved data is retained. / पेमेंटची पडताळणी झाल्यावर कार्यालय पुन्हा उघडेल. जतन केलेली माहिती कायम आहे."};
 return defaults;
}

function checkoutLink(value){
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&["rzp.io","razorpay.com","api.razorpay.com","checkout.razorpay.com"].includes(u.hostname)?u.href:""}catch{return ""}
}
const renewal=!!$("exportOffice");
let current=null;
function updateTrialCountdown(s){const badge=$("aopTrialDaysBadge");if(!badge)return;const days=s?.status==="trial"?remainingDays(s.trial_end):null;badge.hidden=days===null;badge.textContent=days===null?"":`${days} trial ${days===1?"day":"days"} left / ${days} दिवस`;if(days!==null){const model=describeSubscription(s);$("aopSubStatus").textContent=model.title;$("aopSubDetail").textContent=model.detail;}}
function display(s){
 current=s;updateTrialCountdown(s);
 const model=describeSubscription(s);$("aopSubStatus").textContent=model.title;$("aopSubDetail").textContent=model.detail;
 $("aopSubGateway").textContent=s?.status==="lifetime_free"?"No payment needed / पैसे भरण्याची गरज नाही":s?.enabled===false?"Billing not active / बिलिंग बंद":s?.checkout_available===true?"Secure Razorpay checkout available / पेमेंट सेवा उपलब्ध":"Payment not available / पेमेंट उपलब्ध नाही";
 const eligible=s?.enabled===true&&s?.checkout_available===true&&["trial","expired"].includes(s.status);
 const url=eligible?checkoutLink(s.checkout_url):"";
 const open=$("aopSubCheckout");open.hidden=!url;if(url)open.href=url;else open.removeAttribute("href");
 $("aopSubCreate").hidden=!eligible||!!url;
 $("aopSubCancel").hidden=!(s?.gateway_configured===true&&s?.has_subscription===true&&["created","authenticated","active","pending","halted","paused"].includes(s.provider_status));
}
let pending=false,version=0;
const actions=["aopSubRefresh","aopSubCreate","aopSubCancel"];
async function request(action,extra={}){
 if(pending)return;pending=true;const requestId=++version;
 for(const id of actions)$(id).disabled=true;
 $("aopSubGateway").textContent="Checking billing status… / स्थिती तपासत आहे…";
 try{const {data,error}=await window.officeSupabase.auth.getSession();if(error||!data?.session)throw Error("Sign in again.");
 const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({action,...extra}),cache:"no-store",referrerPolicy:"no-referrer"});
 const status=await r.json().catch(()=>({}));if(!r.ok)throw Error(({billing_not_live:"Billing is not active.",merchant_plan_mismatch:"Merchant plan verification failed.",existing_or_pending_subscription:"Subscription already exists or is pending verification. Refresh status.",gateway_not_configured:"Payment gateway is not configured.",trial_ending_soon:"Trial is ending soon. Please retry after it ends.",subscription_creation_review:"Payment setup requires review. Refresh before trying again."})[status.error]||"Subscription request unavailable. Refresh status.");
 if(requestId===version){
   display(status);
   if(renewal){
    window.dispatchEvent(new Event("aop:billing-status"));
    if(status.status==="expired"&&status.has_subscription&&["active","authenticated","pending","halted","paused"].includes(status.provider_status)){
     $("aopSubCreate").hidden=true;
     $("aopSubGateway").textContent="Existing AutoPay found. Refresh payment status or contact Customer Care. / ऑटोपे आधीच नोंदवला आहे. पेमेंटची स्थिती तपासा किंवा ग्राहक सहाय्याशी संपर्क करा.";
    }
   }if(action==="create"&&checkoutLink(status.checkout_url))$("aopSubGateway").textContent="Checkout is ready. Open Razorpay to review and approve the mandate. / पेमेंट मंजूर करण्यासाठी Razorpay उघडा.";}
 }catch(e){if(requestId===version){display(null);$("aopSubGateway").textContent=e.message||"Payment status unavailable.";}}
 finally{pending=false;for(const id of actions)$(id).disabled=false}
}
$("aopSubRefresh").addEventListener("click",()=>request((renewal||current?.has_subscription)?"refresh":"status"));
$("aopSubCreate").addEventListener("click",async()=>{
 if(pending||!current?.enabled||!current?.checkout_available||!["trial","expired"].includes(current.status))return;
 const confirmed=await window.AOPDialog?.confirm("Set up Razorpay AutoPay? ₹299 per month including GST. If your trial has ended, payment may be due now. You must review and approve the mandate on Razorpay. Cancel future charges from My Subscription. / दरमहा ₹२९९ AutoPay सुरू करायचे? ट्रायल संपल्यास आता शुल्क लागू होऊ शकते.");
 if(confirmed)request("create",{accept:true});
});
$("aopSubCancel").addEventListener("click",async()=>{
 if(pending||!current?.has_subscription)return;
 if(await window.AOPDialog?.confirm("Cancel future Razorpay AutoPay charges? Any verified paid period remains available until its end. / पुढील AutoPay शुल्क रद्द करायचे?"))request("cancel",{confirm:true});
});
window.officeSupabase?.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT"){version++;display(null)}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)updateTrialCountdown(current)});
$("v6Account")?.addEventListener("toggle",()=>updateTrialCountdown(current));
request("status");
})();