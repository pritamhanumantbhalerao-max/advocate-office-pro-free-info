(()=>{"use strict";
const $=id=>document.getElementById(id),url="https://bucwzyettrqfudcmmzlt.supabase.co",key="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const client=window.AOPCreateClient(url,key,{auth:{storageKey:"aop-public-classic-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
let mode="login",busy=false,params=new URLSearchParams(location.hash.slice(1)),token=params.get("token"),kind=params.get("kind");
if(token)history.replaceState(null,"",location.pathname);
const say=(t,e=false)=>{$("msg").textContent=t;$("msg").className=e?"notice error":"notice";};
async function api(action,data={},session=false){const h={"Content-Type":"application/json",apikey:key};if(session){const s=await client.auth.getSession();if(s.data?.session)h.Authorization="Bearer "+s.data.session.access_token;}const r=await fetch(url+"/functions/v1/public-email-auth",{method:"POST",headers:h,body:JSON.stringify({action,...data}),cache:"no-store",referrerPolicy:"no-referrer"});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Email service unavailable.");return d;}
const ui=(id,t)=>{const el=$(id);delete el.dataset.aopUi;delete el.dataset.aopRendered;el.textContent=t;window.AOPL10n?.mark(el,t);};
function setMode(m){
 mode=m;const confirm=m==="confirm",link=m==="link",register=confirm&&kind==="signup",pass=link||(confirm&&kind!=="link");
 $("modes").hidden=true;$("emailWrap").hidden=confirm;$("email").required=!confirm;
 $("registrationFields").hidden=!register;$("fullName").required=register;$("chosenUsername").required=register;
 $("passwordWrap").hidden=!pass;$("password").required=pass;$("password").value="";$("password").type="password";$("password").minLength=confirm?12:1;$("password").autocomplete=confirm?"new-password":"current-password";
 $("confirmWrap").hidden=!(confirm&&kind!=="link");$("confirm").required=confirm&&kind!=="link";$("confirm").value="";
 ui("heading",register?"Complete your registration":confirm?(kind==="link"?"Confirm your email association":"Set your new password"):link?"Link email to existing office":m==="signup"?"Create your free office":"Reset password");
 ui("description",register?"Email link received. Choose your name, firm, username and password.":confirm?(kind==="link"?"Confirm while signed into your existing office.":"Set a new password (12 characters minimum)."):link?"Enter your existing office password and email. A verification link will be sent; your records are retained.":"Enter your registered email. A secure link will be sent if eligible.");
 ui("passLabel",confirm?"New password":link?"Current office password":"Password");ui("submit",register?"Create free account":confirm?"Confirm":link||m==="signup"?"Send verification link":"Send reset link");$("emailForm").hidden=false;
}
$("signin").addEventListener("click",()=>location.assign("/login.html"));$("signup").addEventListener("click",()=>location.assign("/login.html?mode=signup"));$("reset").addEventListener("click",()=>{if(!busy)setMode("reset")});
$("emailForm").addEventListener("submit",async e=>{
 e.preventDefault();if(busy)return;busy=true;$("submit").disabled=true;
 try{let d;if(mode==="confirm"){if(kind!=="link"&&$("password").value!==$("confirm").value)throw Error("Passwords do not match.");let data={token,password:$("password").value};if(kind==="signup"){data.username=$("chosenUsername").value.trim().toLowerCase();data.full_name=$("fullName").value.trim();data.firm_name=$("firmName").value.trim();}d=await api("confirm",data,kind==="link");}else d=await api(mode,{email:$("email").value,password:$("password").value},mode==="link");
 $("password").value=$("confirm").value="";say(d.message||"Request completed.");
 if(mode==="confirm"){token=null;$("emailForm").hidden=true;ui("heading","Completed");ui("description",kind==="link"?"Your existing office is unchanged. Return to your office.":"Return to Sign In and use your username and password.");}
 }catch(e){say(e.message,true);}finally{$("submit").disabled=false;busy=false;}
});
(async()=>{try{const d=await api("status");if(!d.enabled){ui("description","Email service is temporarily unavailable. Existing username login still works.");return;}
 if(token&&["signup","reset","link"].includes(kind))setMode("confirm");
 else if(new URLSearchParams(location.search).get("mode")==="link"){const s=await api("link_status",{},true);if(s.linked){ui("description","This office already has a verified email. Use email password reset if needed.");return;}setMode("link");}
 else if(new URLSearchParams(location.search).get("mode")==="signup")location.replace("/login.html?mode=signup");else setMode("reset");
}catch(e){say(e.message,true);}})();
})();