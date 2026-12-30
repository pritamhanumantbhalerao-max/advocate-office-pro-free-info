(()=>{"use strict";
const $=id=>document.getElementById(id);
const root=document.documentElement;
function theme(mode){root.dataset.theme=mode;const label=mode==="dark"?"Light mode":"Dark mode";$("themeToggle").textContent=label;$("themeToggle").dataset.aopUi=label;window.AOPL10n?.mark($("themeToggle"),label);$("themeToggle").setAttribute("aria-pressed",String(mode==="light"));try{localStorage.setItem("advpro-admin-theme",mode)}catch{}}
let savedTheme="light";try{if(localStorage.getItem("advpro-admin-theme")==="dark")savedTheme="dark"}catch{}theme(savedTheme);$("themeToggle").addEventListener("click",()=>theme(root.dataset.theme==="dark"?"light":"dark"));
const confirmModal=message=>new Promise(resolve=>{const d=$("confirmDialog");if(d.open||typeof d.showModal!=="function"){resolve(false);return;}$("confirmMessage").textContent=message.includes("Blocking revokes office access; records are retained.")?message+"\n"+(window.AOPL10n?.text("Blocking revokes office access; records are retained.")||""):message;d.returnValue="cancel";d.addEventListener("close",()=>resolve(d.returnValue==="confirm"),{once:true});d.showModal();});
const url="https://bucwzyettrqfudcmmzlt.supabase.co",key="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const initialType=new URLSearchParams(location.hash.slice(1)).get("type");
const client=window.AOPCreateClient(url,key,{auth:{storageKey:"aop-owner-admin-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const show=id=>{for(const x of ["login","passwordSetup","mfaChallenge","dashboard"])$(x).hidden=x!==id;};
const status=(msg,error=false)=>{$("status").textContent=msg;$("status").className=error?"notice error":"notice";$("status").hidden=!msg;};
let page=0,busy=false;
const run=async fn=>{if(busy)return;busy=true;root.classList.add("is-loading");$("reload").disabled=true;status("");try{await fn();}catch(e){status(e.message||"Unable to complete request.",true);}finally{busy=false;root.classList.remove("is-loading");$("reload").disabled=false;}};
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
if(access.mfaRequired){await showOwnerChallenge();return;}
show("dashboard");window.connectAdminDiagnostics?.(client);renderOwnerSecurity(access);await load();
}
let pendingFactor=null;
function mfaCode(id){const code=$(id).value.trim();if(!/^[0-9]{6}$/.test(code))throw Error("Enter a six-digit verification code.");return code;}
function renderOwnerSecurity(a){
 $("ownerMfaState").textContent=a.mfaEnrolled?"Two-step verification enabled / द्विस्तरीय पडताळणी सक्रिय":"Two-step verification not enrolled / सेटअप बाकी";
 $("ownerSessionCount").textContent=Number.isSafeInteger(a.sessionCount)?"Owner sessions in Auth: "+a.sessionCount+" (includes this session)":"Owner session count unavailable";
 $("ownerRevokeOthers").disabled=!Number.isSafeInteger(a.sessionCount)||a.sessionCount<=1;
}
async function showOwnerChallenge(){
 show("mfaChallenge");$("mfaLoginCode").value="";
 const factors=err(await client.auth.mfa.listFactors()).totp||[];
 const select=$("mfaFactorSelect");select.replaceChildren();
 for(const f of factors){const option=document.createElement("option");option.value=f.id;option.textContent=f.friendly_name||"Authenticator";select.append(option);}
 if(!factors.length)throw Error("No available authenticator. Contact the project owner for account recovery.");
 $("mfaLoginCode").focus();
}
$("mfaChallengeForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{const factorId=$("mfaFactorSelect").value;if(!factorId)throw Error("Choose an authenticator.");err(await client.auth.mfa.challengeAndVerify({factorId,code:mfaCode("mfaLoginCode")}));$("mfaLoginCode").value="";await transition();});});
function clearEnrollment(){pendingFactor=null;$("mfaSecret").textContent="";$("mfaQr").removeAttribute("src");$("mfaQr").hidden=true;$("mfaEnrollCode").value="";$("mfaEnrollPane").hidden=true;$("mfaEnrollStart").disabled=false;}
async function refreshOwnerSecurity(){const a=await api("access");if(a.passwordRequired||a.mfaRequired){await transition();return;}renderOwnerSecurity(a);}
$("securityRefresh").addEventListener("click",()=>run(refreshOwnerSecurity));
$("mfaEnrollStart").addEventListener("click",()=>run(async()=>{
 if(pendingFactor)return;
 if(!await confirmModal("Set up an owner authenticator? After verification it will be required when signing in. Keep access to your authenticator."))return;
 const f=err(await client.auth.mfa.enroll({factorType:"totp",friendlyName:"AdvPro owner "+new Date().toISOString().slice(0,16)}));
 pendingFactor=f.id;$("mfaSecret").textContent=f.totp.secret;const qr=f.totp.qr_code;
 if(typeof qr==="string"&&qr.startsWith("data:image/svg+xml")){$("mfaQr").src=qr;$("mfaQr").hidden=false;}
 $("mfaEnrollPane").hidden=false;$("mfaEnrollStart").disabled=true;$("mfaEnrollCode").focus();
}));
$("mfaEnrollForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{
 if(!pendingFactor)throw Error("Start authenticator setup first.");
 err(await client.auth.mfa.challengeAndVerify({factorId:pendingFactor,code:mfaCode("mfaEnrollCode")}));clearEnrollment();await refreshOwnerSecurity();status("Owner two-step verification enabled.");
});});
$("mfaCancel").addEventListener("click",()=>run(async()=>{if(pendingFactor)err(await client.auth.mfa.unenroll({factorId:pendingFactor}));clearEnrollment();}));
$("ownerRevokeOthers").addEventListener("click",()=>run(async()=>{
 if(!await confirmModal("Sign out every other owner session? This keeps your current session. Other browsers must sign in again."))return;
 err(await client.auth.signOut({scope:"others"}));await refreshOwnerSecurity();status("Other owner sessions signed out.");
}));
$("loginForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{err(await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value}));$("password").value="";await transition();});});
$("reset").addEventListener("click",()=>run(async()=>{const email=$("email").value.trim();if(!email||!$("email").checkValidity())throw Error("Enter your owner email address first.");err(await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+"/admin.html"}));status("If this owner account can receive email, a password reset link will be sent. Check your inbox and spam folder.");}));
$("setPasswordForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{if($("newPassword").value!==$("confirmPassword").value)throw Error("Passwords do not match.");if(new TextEncoder().encode($("newPassword").value).length>72)throw Error("Password is too long.");err(await client.auth.updateUser({password:$("newPassword").value}));$("newPassword").value=$("confirmPassword").value="";await client.auth.signOut({scope:"local"});location.replace("/admin.html");});});
$("logout").addEventListener("click",()=>run(async()=>{err(await client.auth.signOut({scope:"local"}));location.replace("/admin.html");}));
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=String(text??"");if(cls)n.className=cls;if(tag==="button"||tag==="option"){n.dataset.aopUi=String(text??"");window.AOPL10n?.mark(n,text);}return n;}
const date=v=>v?new Date(v).toLocaleString("en-IN"):"—";
let search="",ticketPage=0,rows=[],panel="overview",auditRows=[],accountBilling=Object.create(null);
const remainingDays=(end,now=Date.now())=>{const expiry=Date.parse(end||"");return Number.isFinite(expiry)?Math.max(0,Math.ceil((expiry-now)/86400000)):null;};
const trialDate=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(v)):"—";
function accountPlanLabel(id){const s=accountBilling[id];if(!s)return "Unavailable / उपलब्ध नाही";switch(s.status){case "trial":{const n=remainingDays(s.trial_end);return n===null?"Trial · date unavailable":n+" "+(n===1?"day":"days")+" left / "+n+" दिवस शिल्लक · Ends "+trialDate(s.trial_end)}case "lifetime_free":return "Lifetime Free / कायम मोफत";case "prelaunch_free":return "Trial not started";case "paid":return "Paid · "+trialDate(s.paid_through);case "expired":return "Expired / समाप्त";default:return "Unavailable / उपलब्ध नाही";}}

function val(id,v){$(id).textContent=String(v??"—");}
function setPanel(id){panel=id;for(const b of document.querySelectorAll("[data-panel]")){const yes=b.dataset.panel===id;b.classList.toggle("selected",yes);b.setAttribute("aria-pressed",String(yes));if(yes){const title=b.dataset.aopAdminTitle||b.textContent;val("panelTitle",title);$("panelTitle").dataset.aopUi=title;window.AOPL10n?.mark($("panelTitle"),title);}}for(const s of document.querySelectorAll("[data-view]"))s.hidden=s.dataset.view!==id;}
let errorRequest = 0;
async function refreshErrors(){
 const seq=++errorRequest, list=$("errorRows"), state=$("errorState");
 list.replaceChildren();
 state.textContent="Loading… / तपासत आहे…";
 try{
  const {data,error}=await client.rpc("aop_error_summary");
  if(seq!==errorRequest || $("dashboard").hidden)return;
  if(error || !Array.isArray(data))throw Error();
  const names={dashboard:"Dashboard",office:"Office",caseList:"My Cases",wallet:"Office Wallet",admin:"Super Admin",newInvoice:"New Invoice",invoices:"Invoices",clients:"Clients",settings:"Settings",staffManagement:"Staff",officeTools:"Legal Tools",documentStudio:"Document Studio",invoicePreview:"Invoice Preview"};
  const kinds={Promise:"Unhandled promise",ScriptLoad:"Script load",StyleLoad:"Stylesheet load",Script:"Script error"};
  const fmt=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  for(const r of data){
   const row=document.createElement("li"), label=document.createElement("strong");
   label.textContent=(names[r.area]||"Office")+" · "+(kinds[r.kind]||r.kind);
   row.append(label,document.createElement("br"),String(r.reports)+" × · Last seen / शेवटची नोंद "+fmt.format(new Date(r.last_seen))+" IST");
   list.append(row);
  }
  state.textContent=data.length ? data.reduce((sum,r)=>sum+Number(r.reports),0)+" reports / अहवाल" : "No reports in 7 days / सात दिवसांत अहवाल नाहीत";
 }catch{
  if(seq===errorRequest){list.replaceChildren();state.textContent="Unable to load reports. Retry. / अहवाल मिळाले नाहीत. पुन्हा प्रयत्न करा.";}
 }
}
$("errorRefresh").addEventListener("click",refreshErrors);
let cmSeq=0,cmView=0,cmBusy=false;
function cmDate(v,only=false){
 if(!v||!Number.isFinite(Date.parse(v)))return "—";
 return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric",...(only?{}:{hour:"2-digit",minute:"2-digit"})}).format(new Date(v));
}
function cmPair(parent,label,content){
 const row=document.createElement("div");row.className="cmPair";
 row.append(node("span",label),node("strong",content));parent.append(row);
}
function cmClear(){
 cmView++;cmSeq++;$("cmInput").value="";$("cmHistory").replaceChildren();$("cmResult").replaceChildren();
 $("cmStats").hidden=true;val("cmTime","");val("cmQuota","");val("cmActive","—");$("cmReload").disabled=false;
}
async function cmRefresh(){
 const seq=++cmSeq,history=$("cmHistory");
 history.replaceChildren();$("cmStats").hidden=true;$("cmReload").disabled=true;
 val("cmActive","Checking schedule… / तपासत आहे…");val("cmTime","");val("cmQuota","");
 try{
  const {data:s,error}=await client.rpc("aop_owner_cm_summary");
  if(seq!==cmSeq||$("dashboard").hidden)return;
  if(error||!Array.isArray(s?.runs))throw Error();
  val("cmActive",(s.scheduled?"Schedule active / वेळापत्रक सुरू":"Schedule unavailable / वेळापत्रक तपासा")+(s.legacy?" · Check duplicate scheduler / जुने वेळापत्रक सुरू":""));
  val("cmTime","Next run / पुढील तपासणी · "+cmDate(s.next_at)+"   |   Status as of / स्थिती · "+cmDate(s.asof)+" IST");
  val("cmQuota","Tests left today / आजच्या उरलेल्या चाचण्या · "+s.remaining+" / 10");
  const row=s.runs.find(x=>x.day===s.today);
  const states={claimed:"Selected / निवडले",watching:"Monitoring / तपासणी सुरू",closed:"Finished / पूर्ण",empty:"No eligible cases / पात्र केस नाहीत"};
  const counts=r=>[r.planned+" selected / निवडलेले",r.confirmed+" confirmed / तारीख मिळाली",(r.planned-r.confirmed)+" unconfirmed / बाकी",r.writes+" office updates / बदल"].join(" · ");
  const state=r=>["claimed","watching"].includes(r.state)&&Date.parse(s.asof)>Date.parse(r.started)+35*60000?"Incomplete / अपूर्ण":states[r.state]||"—";
  val("cmPlanned",row?row.planned+" / 10":"—");val("cmConfirmed",row?.confirmed);val("cmMissing",row?row.planned-row.confirmed:"—");val("cmWrites",row?.writes);
  val("cmDay",row?state(row):"No run recorded today / आजची नोंद अजून उपलब्ध नाही");
  $("cmStats").hidden=false;
  if(!s.runs.length)history.append(node("p","No scheduled runs recorded in the last seven days. / मागील सात दिवसांत नियोजित तपासणीची नोंद नाही."));
  for(const r of s.runs){
   const card=node("div","","cmRun");cmPair(card,cmDate(r.day,true),state(r));
   card.append(node("p",counts(r)),node("p","Last checked / शेवटची तपासणी · "+cmDate(r.checked)));history.append(card);
  }
 }catch{if(seq===cmSeq){val("cmActive","Unable to load status. Retry. / स्थिती मिळाली नाही. पुन्हा प्रयत्न करा.");$("cmStats").hidden=true;history.replaceChildren()}}
 finally{if(seq===cmSeq)$("cmReload").disabled=false}
}
$("cmReload").addEventListener("click",cmRefresh);
$("cmInput").addEventListener("input",()=>$("cmResult").replaceChildren());
$("cmForm").addEventListener("submit",async event=>{
 event.preventDefault();
 if(cmBusy||panel!=="court"||$("dashboard").hidden)return;
 const cnr=$("cmInput").value.trim().toUpperCase(),view=cmView,out=$("cmResult");
 if(!/^[A-Z]{4}[0-9]{12}$/.test(cnr)){out.textContent="Enter 4 letters and 12 digits / ४ इंग्रजी अक्षरे आणि १२ अंक भरा.";return}
 cmBusy=true;$("cmTest").disabled=true;$("cmInput").disabled=true;
 const visible=()=>cmView===view&&panel==="court"&&!$("dashboard").hidden;
 try{
  if(!await confirmModal("Send "+cnr+" to CourtMesh for a free check? No office record will change. / मोफत तपासणीसाठी हा CNR पाठवायचा का?")||!visible())return;
  out.textContent="Checking CourtMesh… / तपासत आहे…";
  const {data}=await client.auth.getSession();
  if(!visible()||!data?.session)throw Error();
  const response=await fetch(url+"/functions/v1/advpro-owner-cnr-test",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({cnr}),cache:"no-store",referrerPolicy:"no-referrer",redirect:"error"});
  const r=await response.json();if(!visible())return;
  const messages={invalid:"Invalid CNR / चुकीचा CNR",plan:"Free plan unavailable / मोफत प्लॅन उपलब्ध नाही",cooldown:"Wait 90 seconds between tests / दोन चाचण्यांमध्ये ९० सेकंद थांबा",daily_limit:"Daily test limit reached / आजची मर्यादा संपली",scheduled_sync:"Paused for automatic sync / नियमित तपासणीसाठी थांबवले आहे",limit:"Provider limit reached / नंतर प्रयत्न करा",forbidden:"Sign in again as Super Admin / पुन्हा साइन इन करा"};
  out.replaceChildren();
  if(!response.ok||r.error)out.textContent=messages[r.error]||"Test unavailable / चाचणी झाली नाही";
  else{
   cmPair(out,"CNR",cnr);
   cmPair(out,"Case status / स्थिती",({pending:"Pending / प्रलंबित",disposed:"Disposed / निकाली",decided:"Decided / निकाल",closed:"Closed / बंद"})[r.status]||({pending:"Awaiting data / माहिती प्रलंबित",not_found:"Not found / सापडली नाही",unavailable:"Unavailable / उपलब्ध नाही"})[r.watch]||"—");
   cmPair(out,"Last listed / मागील तारीख",cmDate(r.last,true));
   cmPair(out,"Next hearing / पुढील तारीख",r.next?cmDate(r.next,true):"Not available / उपलब्ध नाही");
   cmPair(out,"Last checked / शेवटची तपासणी (IST)",cmDate(r.checked));
   out.append(node("small","Verify with the court / न्यायालयाकडून खात्री करा."));
  }
  if(r.clean===false)out.append(node("p","Watchlist removal unconfirmed / तात्पुरती यादी काढल्याची खात्री झाली नाही."));
  cmRefresh();
 }catch{if(visible())out.textContent="Test unavailable. Retry later. / नंतर पुन्हा प्रयत्न करा."}
 finally{cmBusy=false;$("cmTest").disabled=false;$("cmInput").disabled=false}
});
client.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT")cmClear()});
function navigate(id){if(panel==="court"&&id!=="court")cmClear();setPanel(id);if(panel==="court")cmRefresh();if(panel==="errors")refreshErrors();if(panel==="support")run(loadTickets);if(panel==="notices")run(loadPush);}
for(const b of document.querySelectorAll("[data-panel]"))b.addEventListener("click",()=>navigate(b.dataset.panel));for(const b of document.querySelectorAll("[data-open]"))b.addEventListener("click",()=>navigate(b.dataset.open));
async function loadUsers(){
const d=await api("list",{page,search});rows=d.users;accountBilling=Object.create(null);
if(rows.length){try{const billing=await billingAdmin("admin_accounts",{users:rows.map(a=>a.id)});if(billing?.accounts&&typeof billing.accounts==="object")accountBilling=billing.accounts;}catch{/* An unavailable billing response must not prevent account management. */}}
for(const [id,v] of Object.entries({total:d.usernameCount,blocked:d.blockedCount,sessions:d.verifiedSessions,analyticsSessions:d.verifiedSessions,phone:d.phoneMappings,legacy:d.legacyMappings}))val(id,v);
val("v6Unblocked",Math.max(0,Number(d.usernameCount)||0)-Math.min(Math.max(0,Number(d.blockedCount)||0),Math.max(0,Number(d.usernameCount)||0)));renderUserPage();
val("page","Page "+(d.page+1)+" · "+d.matchingCount+" matching");$("previous").disabled=d.page===0;$("next").disabled=(d.page+1)*25>=d.matchingCount;
$("csv").disabled=!filteredUserPage().length;
auditRows=Array.isArray(d.audit)?d.audit:[];renderAudit();
}

function filteredUserPage(){
 const filter=$("v6StatusFilter").value,sort=$("v6UserSort").value,statusOf=a=>a.blocked?"blocked":a.active?"enabled":"pending";
 const visible=rows.filter(a=>filter==="all"||statusOf(a)===filter);
 if(sort==="name")visible.sort((a,b)=>String(a.username||"").localeCompare(String(b.username||""),"en-IN"));
 else visible.sort((a,b)=>{const x=Date.parse(a.createdAt)||0,y=Date.parse(b.createdAt)||0;return sort==="old"?x-y:y-x});return visible;
}
async function openUserProfile(account){
 const dialog=$("userProfileDialog"), body=$("userProfileFields");if(dialog.open)return;
 $("userProfileTitle").textContent="User profile / वापरकर्ता माहिती";
 body.replaceChildren(node("p","Loading profile… / माहिती घेत आहे…"));dialog.showModal();
 const requestId=++profileRequest;
 try{const d=await api("user_profile",{userId:account.id});if(!dialog.open||requestId!==profileRequest)return;const p=d.profile;if(!p||p.username!==account.username)throw Error("Profile mismatch.");
 const fields=[["Username / वापरकर्ता नाव",p.username],["Name / नाव",p.name],["Mobile / मोबाईल",p.mobile],["Mobile verification / पडताळणी",p.mobile?(p.mobileVerified?"Verified":"Not verified"):""],["Email / ईमेल",p.email],["Email verification",p.email?(p.emailVerified?"Verified":"Not verified"):""],["Office name / कार्यालयाचे नाव",p.officeName],["Office address / पत्ता",p.officeAddress],["Office contact / कार्यालय संपर्क",p.officeContact],["Bar enrollment / सनद क्रमांक",p.enrollment],["Account created / नोंदणी",date(p.createdAt)],["Last sign-in / शेवटचे लॉगिन",date(p.lastSignIn)],["Status / स्थिती",p.status],["Subscription / सदस्यत्व",accountPlanLabel(account.id)]];
 const dl=document.createElement("dl");dl.className="user-profile-grid";for(const [label,value] of fields){const cell=document.createElement("div");cell.append(node("dt",label),node("dd",value||"Not provided / उपलब्ध नाही"));dl.append(cell)}body.replaceChildren(dl);
 }catch(e){if(dialog.open&&requestId===profileRequest)body.replaceChildren(node("p",e.message||"Profile unavailable.","error"))}
}
let profileRequest=0;$("userProfileDialog").addEventListener("close",()=>{profileRequest++;$("userProfileFields").replaceChildren()});
function renderUserPage(){
 const visibleRows=filteredUserPage();const body=$("users");body.replaceChildren();
for(const a of visibleRows){const tr=document.createElement("tr");tr.append(node("td",a.username),node("td",date(a.createdAt)),node("td",a.blocked?"Blocked":a.active?"Enabled":"Pending",a.blocked?"blocked":""));tr.children[0].dataset.label="Username";tr.children[1].dataset.label="Created";tr.children[2].dataset.label="Status";const plan=node("td",accountPlanLabel(a.id));plan.dataset.label="Subscription / Trial days";plan.style.whiteSpace="normal";tr.append(plan);const td=document.createElement("td");td.dataset.label="Action";const btn=node("button",a.blocked?"Unblock":"Block",a.blocked?"secondary":"danger");btn.addEventListener("click",async()=>{if(!await confirmModal((a.blocked?"Unblock ":"Block ")+a.username+"? Blocking revokes office access; records are retained."))return;run(async()=>{await api(a.blocked?"unblock":"block",{userId:a.id});await loadUsers();status("Account updated.");});});const profile=node('button','View profile / माहिती','secondary');profile.type='button';profile.addEventListener('click',()=>openUserProfile(a));td.append(profile,btn);tr.append(td);body.append(tr);}
if(!visibleRows.length){const tr=document.createElement("tr"),td=node("td","No matching username accounts.");td.colSpan=5;td.dataset.empty="true";tr.append(td);body.append(tr);}

 val("v6PageFiltered",visibleRows.length+" of "+rows.length+" accounts on this page");$("csv").disabled=!visibleRows.length;
}
function renderAudit(){
 const q=$("v6AuditSearch").value.trim().toLowerCase(),items=auditRows.filter(a=>[a.action,a.outcome,date(a.created_at)].some(v=>String(v||"").toLowerCase().includes(q)));$("audit").replaceChildren();
 for(const a of items)$("audit").append(node("li",date(a.created_at)+" · "+a.action+" · "+a.outcome));if(!items.length)$("audit").append(node("li",q?"No matching recorded actions.":"No recorded management actions."));
}
$("v6StatusFilter").addEventListener("change",renderUserPage);$("v6UserSort").addEventListener("change",renderUserPage);$("v6AuditSearch").addEventListener("input",renderAudit);

async function loadPlatform(){
const d=await api("platform");const s=d.settings;
const w=Number(d.registrations.week),m=Number(d.registrations.month);const max=Math.max(1,Number.isFinite(w)?w:0,Number.isFinite(m)?m:0);for(const [id,n] of [["Week",w],["Month",m]]){const bar=$("bar"+id);bar.max=max;bar.value=Number.isFinite(n)?Math.max(0,n):0;val("bar"+id+"Value",Number.isFinite(n)?n:"—");}
for(const [id,v] of Object.entries({week:d.registrations.week,month:d.registrations.month,analyticsWeek:d.registrations.week,analyticsMonth:d.registrations.month,open:d.tickets.open,ticketsOpen:d.tickets.open,ticketsProgress:d.tickets.inProgress,ticketsResolved:d.tickets.resolved,signupStatus:s.signup_open?"Open":"Paused"}))val(id,v);
$("signupOpen").checked=s.signup_open;$("supportOpen").checked=s.support_open;$("maintenance").value=s.maintenance_notice;$("version").value=s.app_version;$("appLink").value=s.app_url;$("appMessage").value=s.app_message;
const list=$("noticeList");list.replaceChildren();
for(const n of d.notices){const item=node("div","","item"),state=!n.active?"Disabled":Date.parse(n.starts_at)>Date.now()?"Scheduled":n.ends_at&&Date.parse(n.ends_at)<=Date.now()?"Expired":"Published";item.append(node("strong",n.title),node("p",n.message),node("p",state+" · "+date(n.starts_at)+(n.ends_at?" to "+date(n.ends_at):" · No expiry")));const btn=node("button",n.active?"Disable":"Enable",n.active?"secondary":"");btn.addEventListener("click",()=>run(async()=>{await api("announcement_active",{id:n.id,active:!n.active});await loadPlatform();await loadUsers();status("Announcement updated.");}));item.append(btn);list.append(item);}
if(!d.notices.length)list.append(node("p","No announcements yet."));
}
async function loadTickets(){const d=await api("tickets",{page:ticketPage,filter:$("ticketFilter").value});const list=$("tickets");list.replaceChildren();for(const t of d.tickets){const item=node("div","","item"),select=document.createElement("select"),reply=document.createElement("textarea"),btn=node("button","Save reply & status");select.setAttribute("aria-label","Ticket status");for(const [v,label] of [["open","Open"],["in_progress","In progress"],["resolved","Resolved"]]){let o=node("option",label);o.value=v;select.append(o);}select.value=t.status;reply.value=t.reply;reply.maxLength=1000;reply.rows=3;reply.placeholder="Reply to this user";reply.setAttribute("aria-label","Support reply");item.append(node("strong","AP-"+String(t.id).replaceAll("-","").slice(0,12).toUpperCase()+" · "+t.username+" · "+t.category),node("p",date(t.created_at)),node("p",t.message),select,reply,btn);btn.addEventListener("click",()=>run(async()=>{await api("ticket_update",{id:t.id,status:select.value,reply:reply.value});await loadTickets();await loadPlatform();await loadUsers();status("Support request updated.");}));list.append(item);}if(!d.tickets.length)list.append(node("p","No matching support requests."));val("ticketPage","Page "+(d.page+1)+" · "+d.count+" requests");$("ticketPrev").disabled=d.page===0;$("ticketNext").disabled=(d.page+1)*25>=d.count;}
async function billingAdmin(action,extra={}){
 const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error("Sign in again.");
 const r=await fetch(url+"/functions/v1/office-subscriptions",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({action,...extra}),cache:"no-store",referrerPolicy:"no-referrer"});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(({live_switch_off:"Enable the server live collection switch in Supabase first.",webhook_confirmation_required:"Confirm the webhook delivery test first.",plan_mismatch:"Razorpay plan must be INR ₹299 every month.",gateway_unreachable_or_rejected:"Razorpay rejected the credentials or could not be reached.",billing_state_changed_refresh:"Settings changed; refresh and retry."})[d.error]||"Billing operation unavailable. Refresh to check the current state.");return d;
}
async function loadBillingReadiness(){
 const target=$("billingReadiness"),verify=$("verifyBilling"),enable=$("enableBilling"),pause=$("pauseBilling"),confirm=$("webhookConfirmed"),report=$("billingCheckReport");if(!target)return;
 target.textContent="Checking billing and gateway readiness…";
 verify.disabled=enable.disabled=pause.disabled=true;confirm.checked=false;report.textContent="";
 try{
 const d=await billingAdmin("admin_summary");target.replaceChildren();
 for(const [label,value] of [["Billing enabled",d.enabled===true?"Yes":"No"],["Gateway credentials",d.gateway_configured===true?"Present (not verified)":"Missing or incomplete"],["Server live collection switch",d.collection_enabled===true?"On":"Off"],["Lifetime-free accounts",d.counts?.lifetime_free??0],["Trial accounts",d.counts?.trial??0],["Paid accounts",d.counts?.paid??0],["Expired accounts",d.counts?.expired??0],["Launch date",d.launch_at?date(d.launch_at):"Not launched"]]){const tile=node("div","","tile");tile.append(node("span",label),node("strong",value));target.append(tile)}
 let verified=false,busy=false;
 const controls=()=>{verify.disabled=busy||!d.gateway_configured;enable.disabled=busy||d.enabled===true||!d.collection_enabled||!verified||!confirm.checked;pause.disabled=busy||d.enabled!==true;};
 confirm.onchange=controls;
 verify.onclick=async()=>{busy=true;verified=false;controls();report.textContent="Checking the live Razorpay plan (read-only)…";try{const q=await billingAdmin("admin_verify_gateway");verified=q.plan_verified===true;d.collection_enabled=q.collection_enabled===true;report.textContent=verified?"Razorpay plan verified: ₹299 INR every month. Webhook delivery must be verified separately."+(d.collection_enabled?"":" Server live switch is OFF."):(q.plan_check==="plan_mismatch"?"Plan mismatch: expected ₹299 INR monthly.":"Gateway verification failed; check live keys and plan ID.");}catch(e){report.textContent=e.message}finally{busy=false;controls()}};
 enable.onclick=async()=>{if(!verified||!confirm.checked||!await confirmModal("Enable live billing for eligible users: 3 months free trial, then ₹299/month including GST with their AutoPay consent? Existing lifetime-free accounts stay free."))return;busy=true;controls();try{await billingAdmin("admin_set_billing",{enabled:true,confirm:true,webhook_verified:true});await loadBillingReadiness();report.textContent="Live billing enabled. No payment was initiated."}catch(e){report.textContent=e.message;busy=false;controls()}};
 pause.onclick=async()=>{if(!await confirmModal("Pause app billing and new checkout? Existing Razorpay AutoPay mandates are NOT cancelled and may continue charging; manage them in Razorpay."))return;busy=true;controls();try{await billingAdmin("admin_set_billing",{enabled:false,confirm:true});await loadBillingReadiness();report.textContent="App billing paused. Existing Razorpay mandates were not cancelled."}catch(e){report.textContent=e.message;busy=false;controls()}};
 controls();
 }catch(e){target.textContent=e.message||"Readiness check failed.";}
}
async function load(){await Promise.all([loadUsers(),loadPlatform(),loadBillingReadiness()]);val("lastRefresh","Data refreshed "+date(new Date().toISOString()));$("overviewCsv").disabled=false;$("overviewPrint").disabled=false;if(panel==="court")await cmRefresh();if(panel==="support")await loadTickets();if(panel==="notices")await loadPush();}
$("clearSearch").addEventListener("click",()=>run(async()=>{$("search").value="";$("v6StatusFilter").value="all";$("v6UserSort").value="recent";search="";page=0;await loadUsers();}));
$("overviewPrint").addEventListener("click",()=>{if(panel==="overview")window.print();});
$("overviewCsv").addEventListener("click",()=>{const ids=[["Username accounts","total"],["Verified sessions","sessions"],["Blocked accounts","blocked"],["Unblocked accounts","v6Unblocked"],["Registrations (7 days)","week"],["Registrations (30 days)","month"],["Open support tickets","open"],["Legacy phone mappings","phone"],["Legacy email mappings","legacy"],["Registration status","signupStatus"],["Last refresh","lastRefresh"]];const quote=v=>'"'+String(v??"").replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const csv=[["Metric","Value"],...ids.map(([n,id])=>[n,$(id).textContent])].map(r=>r.map(quote).join(",")).join("\r\n");const u=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="advpro-platform-overview.csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);});
$("searchForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{search=$("search").value.trim();page=0;await loadUsers();});});
$("csv").addEventListener("click",()=>{const safe=v=>'"'+String(v??"").replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const csv=[["Username","Created","Status","Subscription / Trial days"],...filteredUserPage().map(a=>[a.username,a.createdAt,a.blocked?"Blocked":a.active?"Enabled":"Pending",accountPlanLabel(a.id)])].map(r=>r.map(safe).join(",")).join("\r\n");const objectUrl=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=objectUrl;a.download="advpro-users-page-"+(page+1)+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),2000);});
$("reload").addEventListener("click",()=>run(load));$("previous").addEventListener("click",()=>run(async()=>{page=Math.max(0,page-1);await loadUsers();}));$("next").addEventListener("click",()=>run(async()=>{page++;await loadUsers();}));
$("settingsForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{await api("settings",{signup_open:$("signupOpen").checked,support_open:$("supportOpen").checked,maintenance_notice:$("maintenance").value,app_version:$("version").value,app_url:$("appLink").value,app_message:$("appMessage").value});await loadPlatform();await loadUsers();status("Platform settings saved.");});});
$("noticeForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{const start=$("noticeStart").value,end=$("noticeEnd").value;await api("announce",{title:$("noticeTitle").value,message:$("noticeMessage").value,starts_at:start?new Date(start).toISOString():null,ends_at:end?new Date(end).toISOString():null});$("noticeForm").reset();await loadPlatform();await loadUsers();status("Announcement saved.");});});
$("ticketFilter").addEventListener("change",()=>run(async()=>{ticketPage=0;await loadTickets();}));$("ticketPrev").addEventListener("click",()=>run(async()=>{ticketPage=Math.max(0,ticketPage-1);await loadTickets();}));$("ticketNext").addEventListener("click",()=>run(async()=>{ticketPage++;await loadTickets();}));async function pushApi(action){const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error("Please sign in again.");const r=await fetch(url+"/functions/v1/public-push",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({action}),cache:"no-store",referrerPolicy:"no-referrer"});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Push service unavailable.");return d;}
async function loadPush(){const d=await pushApi("overview");val("pushCount",d.devices);$("pushSend").disabled=!d.devices||d.devices>d.limit;const list=$("pushHistory");list.replaceChildren();for(const x of d.dispatches)list.append(node("li",date(x.requested_at)+" · "+x.state+" · provider accepted "+x.accepted+" · failed "+x.failed+" · expired "+x.expired));if(!d.dispatches.length)list.append(node("li","No broadcasts yet."));}
$("pushReload").addEventListener("click",()=>run(loadPush));
$("pushSend").addEventListener("click",async()=>{if(!await confirmModal("Send one general platform-update notification to eligible opted-in browsers? Only one broadcast per India calendar day."))return;run(async()=>{const d=await pushApi("send");await loadPush();val("pushReport","Provider accepted "+d.accepted+" · Failed "+d.failed+" · Expired "+d.expired+". Acceptance does not confirm display on a device.");});});
/* Enterprise directory: connected routes reuse the owner-authorized APIs above. */
const enterpriseModules=[
["Accounts","User Management","Account search, profile, block and unblock.","accounts","connected"],
["Accounts","Law Firm Management","Firm-specific administrative controls.","","planned"],
["Accounts","Role & Permissions","Separate owner-only access; granular roles not connected.","security","provider"],
["Accounts","Session Management","Owner session count and sign out other sessions; public session aggregate remains in Analytics.","security","connected"],
["Accounts","User Verification","Account status review; manual verification not connected.","accounts","provider"],
["Finance","Revenue & Billing","Existing Razorpay readiness and billing controls.","billing","connected"],
["Finance","Subscription Control","Existing trial and billing activation controls.","billing","connected"],
["Finance","Invoice Reports","Aggregate commercial invoice reports.","","planned"],
["Finance","Refund Management","Refund workflow not connected.","","planned"],
["Finance","Webhook Monitor","Razorpay dashboard link; no live event feed.","billing","provider"],
["Legal","Court Sync","CourtMesh schedule, seven-day history and free CNR tests.","court","connected"],
["Legal","Case & Document Hub","Cross-office case statistics not exposed.","","planned"],
["Legal","Notice Tracker","Office tools deployed; no owner-wide notice data.","","planned"],
["Legal","Legal Workflow","Cross-office task analytics not exposed.","","planned"],
["Legal","Document Storage","Provider storage dashboard; no private documents exposed.","security","provider"],
["Legal","OCR & Scanner","Owner-wide processing statistics.","","planned"],
["Legal","Legal Tool Control","Individual legal-tool feature flags.","","planned"],
["Legal","Import & Export","Owner-wide import activity reports.","","planned"],
["Operations","Automation Center","Dated task ledger, not live job controls.","tasks","provider"],
["Operations","Live Activity","Recent management audit, not live sessions.","security","connected"],
["Growth","Communications","Announcements and opted-in push controls.","notices","connected"],
["Growth","Support Desk","Ticket search, reply and status updates.","support","connected"],
["Growth","App Release Center","Existing app version and APK link settings.","app","connected"],
["Growth","Referral Management","Referral program.","","planned"],
["Growth","Feedback & Reviews","Existing support requests; dedicated reviews not connected.","support","provider"],
["Growth","Content Management","Public announcement publishing.","notices","connected"],
["Growth","Growth Analytics","Actual registration and account activity.","analytics","connected"],
["Infrastructure","Security & Compliance","Owner session validation, optional authenticator and management audit.","security","connected"],
["Infrastructure","System Monitoring","Render and Supabase dashboard links.","security","provider"],
["Infrastructure","Backup & Recovery","Provider backup status; no restore action.","security","provider"],
["Infrastructure","Feature Control","Existing registration/support switches; other flags not connected.","app","connected"],
["Infrastructure","Master Audit Log","Existing management audit and filters.","security","connected"],
["Infrastructure","Platform Settings","Existing app and platform settings.","app","connected"],
["Infrastructure","API Key Management","Provider integration status; keys never exposed.","security","provider"],
["Infrastructure","Database Monitoring","Supabase provider dashboard.","security","provider"],
["Infrastructure","Error Center","7-day error counts by area and type.","errors","connected"],
["Infrastructure","Maintenance Control","Existing maintenance announcement setting.","app","connected"],
["Infrastructure","Privacy & Consent","Existing opted-in push controls; consent center not connected.","notices","provider"],
["Infrastructure","Data Export Center","Existing account and overview exports.","overview","connected"],
["Infrastructure","Admin Team","Granular team roles.","","planned"],
["Infrastructure","Incident Center","Dedicated incident workflows.","","planned"],
["Infrastructure","Analytics Reports","Existing registration analytics and overview export.","analytics","connected"],
["Infrastructure","Service Status Page","Provider dashboards; public status page not connected.","security","provider"]
];
const moduleSearch=$("enterpriseSearch"),moduleFilter=$("enterpriseFilter");
function renderEnterpriseCatalog(){
 const q=moduleSearch.value.trim().toLowerCase(),f=moduleFilter.value;
 const subset=enterpriseModules.filter(m=>(f==="all"||m[4]===f)&&m.join(" ").toLowerCase().includes(q));
 $("enterpriseModuleCount").textContent=subset.length+" of "+enterpriseModules.length+" modules";
 const container=$("enterpriseCatalog");container.replaceChildren();
 for(const m of subset){
  const card=node("article","","enterprise-module");
  const top=node("div","","enterprise-module-top");
  top.append(node("span",m[0],"enterprise-category"),node("span",m[4]==="connected"?"Connected":m[4]==="provider"?"Status / provider":"Planned","enterprise-badge "+m[4]));
  card.append(top,node("h3",m[1]),node("p",m[2]));
  if(m[3]){const btn=node("button","Open "+(m[4]==="provider"?"status / provider":"controls")+" →","secondary");btn.type="button";btn.addEventListener("click",()=>navigate(m[3]));card.append(btn);}
  else card.append(node("span","Backend integration required","enterprise-pending"));
  container.append(card);
 }
}
moduleSearch.addEventListener("input",renderEnterpriseCatalog);moduleFilter.addEventListener("change",renderEnterpriseCatalog);renderEnterpriseCatalog();
let financeHidden=false;const privacyButton=$("enterprisePrivacy");
privacyButton.addEventListener("click",()=>{
 financeHidden=!financeHidden;
 root.classList.toggle("enterprise-finance-hidden",financeHidden);
 privacyButton.textContent=financeHidden?"Show financial figures":"Hide financial figures";
 privacyButton.setAttribute("aria-pressed",String(financeHidden));
 for(const note of document.querySelectorAll(".enterprise-financial-note"))note.hidden=!financeHidden;
});

run(transition);
})();