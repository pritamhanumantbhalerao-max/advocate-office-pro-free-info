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
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=String(text??"");if(cls)n.className=cls;return n;}
const date=v=>v?new Date(v).toLocaleString("en-IN"):"—";
let search="",ticketPage=0,rows=[],panel="overview";
function val(id,v){$(id).textContent=String(v??"—");}
function setPanel(id){panel=id;for(const b of document.querySelectorAll("[data-panel]")){const yes=b.dataset.panel===id;b.classList.toggle("selected",yes);b.setAttribute("aria-pressed",String(yes));if(yes)val("panelTitle",b.textContent);}for(const s of document.querySelectorAll("[data-view]"))s.hidden=s.dataset.view!==id;}
for(const b of document.querySelectorAll("[data-panel]"))b.addEventListener("click",()=>{setPanel(b.dataset.panel);if(panel==="support")run(loadTickets);if(panel==="notices")run(loadPush);if(panel==="revenue")run(loadAds);});
async function loadUsers(){
const d=await api("list",{page,search});rows=d.users;
for(const [id,v] of Object.entries({total:d.usernameCount,blocked:d.blockedCount,sessions:d.verifiedSessions,analyticsSessions:d.verifiedSessions,phone:d.phoneMappings,legacy:d.legacyMappings}))val(id,v);
const body=$("users");body.replaceChildren();
for(const a of rows){const tr=document.createElement("tr");tr.append(node("td",a.username),node("td",date(a.createdAt)),node("td",a.blocked?"Blocked":a.active?"Enabled":"Pending",a.blocked?"blocked":""));const td=document.createElement("td"),btn=node("button",a.blocked?"Unblock":"Block",a.blocked?"secondary":"danger");btn.addEventListener("click",()=>{if(!confirm((a.blocked?"Unblock ":"Block ")+a.username+"? Blocking revokes office access; records are retained."))return;run(async()=>{await api(a.blocked?"unblock":"block",{userId:a.id});await loadUsers();status("Account updated.");});});td.append(btn);tr.append(td);body.append(tr);}
if(!rows.length){const tr=document.createElement("tr"),td=node("td","No matching username accounts.");td.colSpan=4;tr.append(td);body.append(tr);}
val("page","Page "+(d.page+1)+" · "+d.matchingCount+" matching");$("previous").disabled=d.page===0;$("next").disabled=(d.page+1)*25>=d.matchingCount;
$("csv").disabled=!rows.length;
$("audit").replaceChildren();for(const a of d.audit)$("audit").append(node("li",date(a.created_at)+" · "+a.action+" · "+a.outcome));if(!d.audit.length)$("audit").append(node("li","No recorded management actions."));
}
async function loadPlatform(){
const d=await api("platform");const s=d.settings;
for(const [id,v] of Object.entries({week:d.registrations.week,month:d.registrations.month,analyticsWeek:d.registrations.week,analyticsMonth:d.registrations.month,open:d.tickets.open,ticketsOpen:d.tickets.open,ticketsProgress:d.tickets.inProgress,ticketsResolved:d.tickets.resolved,signupStatus:s.signup_open?"Open":"Paused"}))val(id,v);
$("signupOpen").checked=s.signup_open;$("supportOpen").checked=s.support_open;$("maintenance").value=s.maintenance_notice;$("version").value=s.app_version;$("appLink").value=s.app_url;$("appMessage").value=s.app_message;
const list=$("noticeList");list.replaceChildren();
for(const n of d.notices){const item=node("div","","item"),state=!n.active?"Disabled":Date.parse(n.starts_at)>Date.now()?"Scheduled":n.ends_at&&Date.parse(n.ends_at)<=Date.now()?"Expired":"Published";item.append(node("strong",n.title),node("p",n.message),node("p",state+" · "+date(n.starts_at)+(n.ends_at?" to "+date(n.ends_at):" · No expiry")));const btn=node("button",n.active?"Disable":"Enable",n.active?"secondary":"");btn.addEventListener("click",()=>run(async()=>{await api("announcement_active",{id:n.id,active:!n.active});await loadPlatform();await loadUsers();status("Announcement updated.");}));item.append(btn);list.append(item);}
if(!d.notices.length)list.append(node("p","No announcements yet."));
}
async function loadTickets(){const d=await api("tickets",{page:ticketPage,filter:$("ticketFilter").value});const list=$("tickets");list.replaceChildren();for(const t of d.tickets){const item=node("div","","item"),select=document.createElement("select"),reply=document.createElement("textarea"),btn=node("button","Save reply & status");select.setAttribute("aria-label","Ticket status");for(const [v,label] of [["open","Open"],["in_progress","In progress"],["resolved","Resolved"]]){let o=node("option",label);o.value=v;select.append(o);}select.value=t.status;reply.value=t.reply;reply.maxLength=1000;reply.rows=3;reply.placeholder="Reply to this user";reply.setAttribute("aria-label","Support reply");item.append(node("strong",t.username+" · "+t.category),node("p",date(t.created_at)),node("p",t.message),select,reply,btn);btn.addEventListener("click",()=>run(async()=>{await api("ticket_update",{id:t.id,status:select.value,reply:reply.value});await loadTickets();await loadPlatform();await loadUsers();status("Support request updated.");}));list.append(item);}if(!d.tickets.length)list.append(node("p","No matching support requests."));val("ticketPage","Page "+(d.page+1)+" · "+d.count+" requests");$("ticketPrev").disabled=d.page===0;$("ticketNext").disabled=(d.page+1)*25>=d.count;}
async function load(){await Promise.all([loadUsers(),loadPlatform()]);if(panel==="support")await loadTickets();if(panel==="notices")await loadPush();if(panel==="revenue")await loadAds();}
$("searchForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{search=$("search").value.trim();page=0;await loadUsers();});});
$("csv").addEventListener("click",()=>{const safe=v=>'"'+String(v??"").replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const csv=[["Username","Created","Status"],...rows.map(a=>[a.username,a.createdAt,a.blocked?"Blocked":a.active?"Enabled":"Pending"])].map(r=>r.map(safe).join(",")).join("\r\n");const objectUrl=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=objectUrl;a.download="advpro-users-page-"+(page+1)+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),2000);});
$("reload").addEventListener("click",()=>run(load));$("previous").addEventListener("click",()=>run(async()=>{page=Math.max(0,page-1);await loadUsers();}));$("next").addEventListener("click",()=>run(async()=>{page++;await loadUsers();}));
$("settingsForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{await api("settings",{signup_open:$("signupOpen").checked,support_open:$("supportOpen").checked,maintenance_notice:$("maintenance").value,app_version:$("version").value,app_url:$("appLink").value,app_message:$("appMessage").value});await loadPlatform();await loadUsers();status("Platform settings saved.");});});
$("noticeForm").addEventListener("submit",e=>{e.preventDefault();run(async()=>{const start=$("noticeStart").value,end=$("noticeEnd").value;await api("announce",{title:$("noticeTitle").value,message:$("noticeMessage").value,starts_at:start?new Date(start).toISOString():null,ends_at:end?new Date(end).toISOString():null});$("noticeForm").reset();await loadPlatform();await loadUsers();status("Announcement saved.");});});
$("ticketFilter").addEventListener("change",()=>run(async()=>{ticketPage=0;await loadTickets();}));$("ticketPrev").addEventListener("click",()=>run(async()=>{ticketPage=Math.max(0,ticketPage-1);await loadTickets();}));$("ticketNext").addEventListener("click",()=>run(async()=>{ticketPage++;await loadTickets();}));async function pushApi(action){const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error("Please sign in again.");const r=await fetch(url+"/functions/v1/public-push",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({action}),cache:"no-store",referrerPolicy:"no-referrer"});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Push service unavailable.");return d;}
async function loadPush(){const d=await pushApi("overview");val("pushCount",d.devices);$("pushSend").disabled=!d.devices||d.devices>d.limit;const list=$("pushHistory");list.replaceChildren();for(const x of d.dispatches)list.append(node("li",date(x.requested_at)+" · "+x.state+" · provider accepted "+x.accepted+" · failed "+x.failed+" · expired "+x.expired));if(!d.dispatches.length)list.append(node("li","No broadcasts yet."));}
$("pushReload").addEventListener("click",()=>run(loadPush));
$("pushSend").addEventListener("click",()=>{if(!confirm("Send one general platform-update notification to eligible opted-in browsers? Only one broadcast per India calendar day."))return;run(async()=>{const d=await pushApi("send");await loadPush();val("pushReport","Provider accepted "+d.accepted+" · Failed "+d.failed+" · Expired "+d.expired+". Acceptance does not confirm display on a device.");});});
async function loadAds(){const d=await api("ad_snapshot");const root=$("adSnapshots");root.replaceChildren();for(const a of d.reports){const card=node("div","","item");card.append(node("strong",(a.source==="admob"?"AdMob":"AdSense")+" · "+a.scope),node("p",a.review_status),node("p","Period: "+a.period+" · Checked "+date(a.checked_at)));if(a.estimated_earnings!==null){card.append(node("p","Estimated earnings: "+new Intl.NumberFormat("en-IN",{style:"currency",currency:a.currency}).format(Number(a.estimated_earnings))),node("p","Ad requests: "+a.requests+" · Impressions: "+a.impressions));}else card.append(node("p","Earnings have not been checked for this site."));root.append(card);}if(!d.reports.length)root.append(node("p","No verified snapshot available."));}run(transition);
})();