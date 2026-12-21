(()=>{
"use strict";
const card=document.getElementById("aopSubscription");if(!card)return;
const $=id=>document.getElementById(id);
const endpoint="https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/office-subscriptions";
const key="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const date=v=>{if(!v||!Number.isFinite(Date.parse(v)))return "";return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(v))};
function describeSubscription(s){
 const defaults={title:"Status unavailable / स्थिती उपलब्ध नाही",detail:"Refresh to check your account. / पुन्हा तपासा."};
 if(!s||typeof s.status!=="string")return defaults;
 if(s.status==="lifetime_free")return {title:"Lifetime Free · ₹0 / कायम मोफत",detail:"No subscription fee required for this account. / या खात्यासाठी सदस्यत्व शुल्क नाही."};
 if(s.status==="prelaunch_free")return {title:"Free access / मोफत प्रवेश",detail:"Billing has not launched. Your trial has not started. / बिलिंग सुरू झालेले नाही. ट्रायल सुरू झालेली नाही."};
 if(s.status==="trial")return {title:"Free Trial / मोफत ट्रायल",detail:date(s.trial_end)?"Trial ends "+date(s.trial_end)+" / ट्रायल समाप्ती":"Trial end date unavailable / समाप्ती दिनांक उपलब्ध नाही"};
 if(s.status==="paid")return {title:"Subscription active / सदस्यत्व सक्रिय",detail:date(s.paid_through)?"Paid through "+date(s.paid_through)+" / शुल्क भरलेली अंतिम तारीख":"Paid period unavailable / कालावधी उपलब्ध नाही"};
 if(s.status==="expired")return {title:"Trial or subscription expired / कालावधी समाप्त",detail:"Check subscription availability below. / सदस्यत्वाची उपलब्धता तपासा."};
 return defaults;
}
function display(s){
 const model=describeSubscription(s);$("aopSubStatus").textContent=model.title;$("aopSubDetail").textContent=model.detail;
 $("aopSubGateway").textContent=s?.status==="lifetime_free"?"No payment needed / पैसे भरण्याची गरज नाही":s?.enabled===false?"Billing not active / बिलिंग बंद":s?.checkout_available===true?"Subscription checkout is available through the billing service / सदस्यत्व सेवा उपलब्ध":"Payment not available / पेमेंट उपलब्ध नाही";
}
let pending=false,version=0;
async function refresh(){
 if(pending)return;pending=true;const request=++version;const btn=$("aopSubRefresh");btn.disabled=true;$("aopSubGateway").textContent="Checking billing status… / स्थिती तपासत आहे…";
 try{const {data,error}=await window.officeSupabase.auth.getSession();if(error||!data?.session)throw Error("No session");
 const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({action:"status"}),cache:"no-store",referrerPolicy:"no-referrer"});
 if(!r.ok)throw Error("Status unavailable");const status=await r.json();if(request===version)display(status);
 }catch{if(request===version)display(null)}finally{pending=false;btn.disabled=false}
}
$("aopSubRefresh").addEventListener("click",refresh);
window.officeSupabase?.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT"){version++;display(null)}});
refresh();
})();