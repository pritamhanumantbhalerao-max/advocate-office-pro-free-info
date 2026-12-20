"use strict";
const button=document.getElementById("probe"), status=document.getElementById("status");
let pop=null, ticket=null;
const endpoint="https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/public-phone-otp";
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
async function hash(v){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,"0")).join("")}
async function call(body){const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error||"Request failed");return v}
button.onclick=async()=>{
 pop=window.open("about:blank","peLoginWindow","width=500,height=560");
 if(!pop){status.textContent="Please allow the verification popup.";return}
 try{const verifier=random();const d=await call({action:"begin",verifier_hash:await hash(verifier)});ticket={state:d.state,verifier};const params=new URLSearchParams({client_id:"15192040842560366222",auth_type:"8",origin:location.href});pop.location.href="https://auth.phone.email/log-in?"+params.toString();status.textContent="Complete verification in the provider window."}catch(e){status.textContent=e.message;pop.close();}
};
window.addEventListener("message",async e=>{
 if(e.origin!=="https://auth.phone.email"||e.source!==pop||String(e.data?.flag_phone)!=="1"||!ticket)return;
 const data=ticket;ticket=null;
 try{const out=await call({action:"probe",state:data.state,verifier:data.verifier,user_json_url:e.data.user_json_url});status.textContent="Provider connection: "+JSON.stringify(out);pop.close()}catch(err){status.textContent=err.message;}
});
