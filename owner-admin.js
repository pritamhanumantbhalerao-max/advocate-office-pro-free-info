(()=>{"use strict";
const $=id=>document.getElementById(id);
const url="https://bucwzyettrqfudcmmzlt.supabase.co",key="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const initialType=new URLSearchParams(location.hash.slice(1)).get("type");
const client=window.AOPCreateClient(url,key,{auth:{storageKey:"aop-owner-admin-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const show=id=>{for(const x of ["login","passwordSetup","dashboard"])$(x).hidden=x!==id;};
const status=(msg,error=false)=>{$("status").textContent=msg;$("status").className=error?"notice error":"notice";$("status").hidden=!msg;};
let page=0,busy=false;
const run=async fn=>{if(busy)return;busy=true;status("");try{await fn();}catch(e){status(e.message||"Unable to complete request.",true);}finally{busy=false;}};
async function api(action,extra={}){
const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error("Please sign in again.");
const r=await fetch(url+"/functions/v1/public-owner-admin",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({action,...extra}),cache:"no-store",referrerPolicy:"no-referrer"});
const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Admin service unavailable.");return d;}
function err(r){if(r.error)throw Error(r.error.message);return r.data;}
async function transition(){
let session=err(await client.auth.getSession()).session;
if(!session){show("login");$("logout").hidden=true;return;}
$("logout").hidden=false;
let access;
try{access=await api("access");}catch(e){await client.auth.signOut({scope:"local"});show("login");$("logout").hidden=true;throw e;}
if(initialType==="invite"||initialType==="recovery"){show("passwordSetup");return;}
await enter(access);
}
async function enter(access){
if(access.passwordRequired){await client.auth.signOut({scope:"local"});show("login");$("logout").hidden=true;status("Sign in with your owner email and password.");return;}
show("dashboard");await load();
}
$("loginForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{err(await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value}));$("password").value="";await transition();});});
$("reset").addEventListener("click",()=>run(async()=>{const email=$("email").value.trim();if(!email||!$("email").checkValidity())throw Error("Enter your owner email address first.");err(await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+"/admin.html"}));status("If this owner account can receive email, a password reset link will be sent. Check your inbox and spam folder.");}));
$("setPasswordForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{if($("newPassword").value!==$("confirmPassword").value)throw Error("Passwords do not match.");if(new TextEncoder().encode($("newPassword").value).length>72)throw Error("Password is too long.");err(await client.auth.updateUser({password:$("newPassword").value}));$("newPassword").value=$("confirmPassword").value="";await client.auth.signOut({scope:"local"});location.replace("/admin.html");});});
$("logout").addEventListener("click",()=>run(async()=>{err(await client.auth.signOut({scope:"local"}));location.replace("/admin.html");}));
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
async function load(){
const d=await api("list",{page});
for(const [id,val] of Object.entries({total:d.usernameCount,blocked:d.blockedCount,sessions:d.verifiedSessions,phone:d.phoneMappings,legacy:d.legacyMappings}))$(id).textContent=String(val);
const tbody=$("users");tbody.replaceChildren();
for(const a of d.users){const tr=document.createElement("tr");tr.append(node("td",a.username),node("td",new Date(a.createdAt).toLocaleDateString("en-IN")),node("td",a.blocked?"Blocked":a.active?"Enabled":"Pending",a.blocked?"blocked":""));const td=document.createElement("td"),btn=node("button",a.blocked?"Unblock":"Block",a.blocked?"secondary":"danger");btn.addEventListener("click",()=>{if(!confirm((a.blocked?"Unblock ":"Block ")+a.username+"? Blocking revokes office access; records are retained."))return;run(async()=>{await api(a.blocked?"unblock":"block",{userId:a.id});status("Account updated.");await load();});});td.append(btn);tr.append(td);tbody.append(tr);}
if(!d.users.length){const tr=document.createElement("tr"),td=node("td","No username accounts on this page.");td.colSpan=4;tr.append(td);tbody.append(tr);}
$("page").textContent="Page "+(d.page+1);$("previous").disabled=d.page===0;$("next").disabled=(d.page+1)*25>=d.usernameCount;
$("audit").replaceChildren();for(const a of d.audit)$("audit").append(node("li",new Date(a.created_at).toLocaleString("en-IN")+" · "+a.action+" · "+a.outcome));if(!d.audit.length)$("audit").append(node("li","No recorded management actions."));
}
$("reload").addEventListener("click",()=>run(load));$("previous").addEventListener("click",()=>run(async()=>{page=Math.max(0,page-1);await load();}));$("next").addEventListener("click",()=>run(async()=>{page++;await load();}));
run(transition);
})();