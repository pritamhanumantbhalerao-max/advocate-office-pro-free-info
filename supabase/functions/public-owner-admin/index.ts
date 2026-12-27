import { createClient } from "npm:@supabase/supabase-js@2.120.1";
const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const sites=new Set(["https://advpro.in","https://www.advpro.in","https://advocate-office-public-free.onrender.com"]);
const uuid=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
Deno.serve(async(req)=>{
const origin=req.headers.get("origin")||"",allowed=sites.has(origin);
const headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info"};
if(allowed)headers["Access-Control-Allow-Origin"]=origin;
const out=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
if(req.method==="OPTIONS")return new Response(null,{status:allowed?204:403,headers});
if(!allowed||req.method!=="POST")return out(403,{error:"Not permitted."});
try{
const token=req.headers.get("authorization")?.replace(/^Bearer /i,"");
if(!token)return out(401,{error:"Sign in first."});
const u=await admin.auth.getUser(token);
if(u.error||!u.data.user||!u.data.user.email_confirmed_at)return out(401,{error:"Verified owner sign-in required."});
const actor=u.data.user.id;
const own=await admin.from("aop_admin_owners").select("user_id").eq("user_id",actor).maybeSingle();
if(own.error||!own.data)return out(403,{error:"Owner access only."});
const chunk=token.split(".")[1];const c=JSON.parse(atob(chunk.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(chunk.length/4)*4,"=")));
const text=await req.text();if(text.length>4000)return out(413,{error:"Request too large."});
const b=JSON.parse(text);if(!b||typeof b!=="object")return out(400,{error:"Invalid request."});
const passwordLogin=Array.isArray(c.amr)&&c.amr.some((m:any)=>m.method==="password");
const guard=await admin.rpc("aop_owner_session_security",{p_user:actor,p_session:uuid(c.session_id)?c.session_id:null,p_aal:typeof c.aal==="string"?c.aal:"aal1"});
if(guard.error)return out(503,{error:"Owner session verification unavailable."});
if(!guard.data?.active)return out(401,{error:"Owner session expired or revoked. Sign in again."});
if(b.action==="access")return out(200,{owner:true,mfaRequired:guard.data.mfaRequired===true,mfaEnrolled:guard.data.mfaEnrolled===true,sessionCount:guard.data.sessionCount,passwordRequired:!passwordLogin});
if(!passwordLogin)return out(403,{error:"Sign in with your owner email and password."});
if(guard.data.mfaRequired)return out(403,{error:"Owner two-step verification required."});
if(b.action==="ad_snapshot"){const r=await admin.from("aop_ad_report_snapshot").select("*").order("source");if(r.error)return out(503,{error:"Advertising report snapshot unavailable."});return out(200,{reports:r.data});}

const tidy=(v:unknown,max:number)=>typeof v==="string"&&v.trim().length<=max?v.trim():null;
const readPage=Number.isInteger(b.page)&&b.page>=0&&b.page<10000?b.page:0;
if(b.action==="platform"){
const now=Date.now();
const [settings,notices,open,inprogress,resolved,week,month]=await Promise.all([
admin.from("aop_platform_settings").select("*").eq("id",true).single(),
admin.from("aop_platform_announcements").select("*").order("created_at",{ascending:false}).limit(100),
...["open","in_progress","resolved"].map(s=>admin.from("aop_platform_support").select("id",{count:"exact",head:true}).eq("status",s)),
...([7,30].map(days=>admin.from("aop_username_accounts").select("username",{count:"exact",head:true}).gte("created_at",new Date(now-days*86400000).toISOString())))
]);
if([settings,notices,open,inprogress,resolved,week,month].some(r=>r.error))return out(503,{error:"Platform summary unavailable."});
return out(200,{settings:settings.data,notices:notices.data,tickets:{open:open.count,inProgress:inprogress.count,resolved:resolved.count},registrations:{week:week.count,month:month.count}});
}
if(b.action==="tickets"){
const filter=["open","in_progress","resolved"].includes(b.filter)?b.filter:null;
let q=admin.from("aop_platform_support").select("id,user_id,category,message,status,reply,created_at,updated_at",{count:"exact"}).order("created_at",{ascending:false});
if(filter)q=q.eq("status",filter);
const r=await q.range(readPage*25,readPage*25+24);
if(r.error)return out(503,{error:"Tickets unavailable."});
const ids=[...new Set((r.data||[]).map(t=>t.user_id))];
let names=new Map();
if(ids.length){const a=await admin.from("aop_username_accounts").select("user_id,username").in("user_id",ids);if(a.error)return out(503,{error:"Ticket accounts unavailable."});names=new Map((a.data||[]).map(x=>[x.user_id,x.username]));}
return out(200,{count:r.count,page:readPage,tickets:(r.data||[]).map(({user_id,...t})=>({...t,username:names.get(user_id)||"Existing account"}))});
}
if(["settings","announce","announcement_active","ticket_update"].includes(b.action)){
let mutation:()=>PromiseLike<any>;
if(b.action==="settings"){
const maintenance_notice=tidy(b.maintenance_notice,500),app_version=tidy(b.app_version,40),app_url=tidy(b.app_url,500),app_message=tidy(b.app_message,500);
if(typeof b.signup_open!=="boolean"||typeof b.support_open!=="boolean"||[maintenance_notice,app_version,app_url,app_message].some(x=>x===null))return out(400,{error:"Invalid settings."});
if(app_url){try{const u=new URL(app_url);if(u.protocol!=="https:"||u.username||u.password||u.port||!["advpro.in","www.advpro.in","advocate-office-public-free.onrender.com","play.google.com","github.com"].includes(u.hostname)||(u.hostname==="github.com"&&!u.pathname.startsWith("/pritamhanumantbhalerao-max/advocate-office-pro-free-info/releases/")))throw Error();}catch{return out(400,{error:"Use an HTTPS ADVPRO, Google Play or approved GitHub release URL."});}}
mutation=()=>admin.from("aop_platform_settings").update({signup_open:b.signup_open,support_open:b.support_open,maintenance_notice,app_version,app_url,app_message,updated_at:new Date().toISOString()}).eq("id",true).select("id").single();
}else if(b.action==="announce"){
const title=tidy(b.title,120),message=tidy(b.message,1000);
let start=b.starts_at?Date.parse(b.starts_at):Date.now(),end=b.ends_at?Date.parse(b.ends_at):null;
if(!title||!message||!Number.isFinite(start)||(end!==null&&(!Number.isFinite(end)||end<=start)))return out(400,{error:"Enter a title, message and valid schedule."});
mutation=()=>admin.from("aop_platform_announcements").insert({title,message,starts_at:new Date(start).toISOString(),ends_at:end===null?null:new Date(end).toISOString()}).select("id").single();
}else if(b.action==="announcement_active"){
if(!uuid(b.id)||typeof b.active!=="boolean")return out(400,{error:"Invalid announcement."});
mutation=()=>admin.from("aop_platform_announcements").update({active:b.active}).eq("id",b.id).select("id").single();
}else{
const reply=tidy(b.reply,1000);
if(!uuid(b.id)||!["open","in_progress","resolved"].includes(b.status)||reply===null)return out(400,{error:"Invalid ticket update."});
mutation=()=>admin.from("aop_platform_support").update({status:b.status,reply,updated_at:new Date().toISOString()}).eq("id",b.id).select("id").single();
}
const logged=await admin.from("aop_admin_audit").insert({actor_id:actor,action:b.action,outcome:"requested"}).select("id").single();
if(logged.error||!logged.data)return out(503,{error:"Audit unavailable; no change made."});
let ok=false;try{const m=await mutation();ok=!m.error&&!!m.data;}catch{}
const auditResult=await admin.from("aop_admin_audit").update({outcome:ok?"success":"failed"}).eq("id",logged.data.id);
if(auditResult.error)return out(503,{error:"Audit completion failed; refresh before retrying."});
return ok?out(200,{ok:true}):out(503,{error:"Change could not be completed."});
}
// Return only explicitly requested account/profile fields, never office data or credential material.
// The existing verified owner & password-session checks above also guard this operation.
if(b.action==="user_profile"){
 if(!uuid(b.userId))return out(400,{error:"Invalid account."});
 const target=await admin.from("aop_username_accounts").select("username,user_id,active,created_at").eq("user_id",b.userId).maybeSingle();
 if(target.error||!target.data)return out(404,{error:"Account not found."});
 const logged=await admin.from("aop_admin_audit").insert({actor_id:actor,target_id:b.userId,action:"view_user_profile",outcome:"requested"}).select("id").single();
 if(logged.error||!logged.data)return out(503,{error:"Audit unavailable; profile not disclosed."});
 const clean=(v:unknown,max=300)=>typeof v==="string"?v.trim().slice(0,max):"";
 let profile:any=null;
 try{
  const [auth,office,phone,email,block]=await Promise.all([
   admin.auth.admin.getUserById(b.userId),
   admin.from("practice_state").select("office_name:data->settings->>name,office_address:data->settings->>address,office_contact:data->settings->>contact,enrollment:data->settings->>enroll").eq("user_id",b.userId).maybeSingle(),
   admin.from("aop_phone_accounts").select("phone_e164").eq("user_id",b.userId).maybeSingle(),
   admin.from("aop_email_accounts").select("email,verified_at").eq("user_id",b.userId).maybeSingle(),
   admin.from("aop_admin_blocks").select("user_id").eq("user_id",b.userId).maybeSingle()
  ]);
  if([auth,office,phone,email,block].some(r=>r.error)||!auth.data.user)throw Error("lookup");
  const user=auth.data.user,meta=user.user_metadata||{},settings=office.data||{};
  const verifiedPhone=clean(phone.data?.phone_e164||((user.phone_confirmed_at&&user.phone)||""),40);
  profile={username:target.data.username,name:clean(meta.display_name,150),mobile:verifiedPhone||clean(meta.mobile_number,40),mobileVerified:!!verifiedPhone,
   email:clean(email.data?.email||meta.email,254),emailVerified:!!email.data?.verified_at,officeName:clean(settings.office_name,150),officeAddress:clean(settings.office_address,600),
   officeContact:clean(settings.office_contact,100),enrollment:clean(settings.enrollment,100),createdAt:target.data.created_at,lastSignIn:user.last_sign_in_at||null,
   status:block.data?"Blocked":target.data.active?"Enabled":"Pending"};
 }catch{}
 const auditDone=await admin.from("aop_admin_audit").update({outcome:profile?"success":"failed"}).eq("id",logged.data.id);
 if(auditDone.error||!profile)return out(503,{error:"Unable to retrieve audited profile."});
 return out(200,{profile});
}
if(b.action==="list"){
const page=Number.isInteger(b.page)&&b.page>=0&&b.page<10000?b.page:0;
const search=typeof b.search==="string"?b.search.trim().toLowerCase().slice(0,32):"";
if(search&&!/^[a-z0-9_.-]+$/.test(search))return out(400,{error:"Invalid username search."});
let usersQuery=admin.from("aop_username_accounts").select("username,user_id,active,created_at",{count:"exact"});if(search)usersQuery=usersQuery.ilike("username","%"+search+"%");
const [users,blocks,sessions,phone,legacy,audit,total]=await Promise.all([
usersQuery.order("created_at",{ascending:false}).range(page*25,page*25+24),
admin.from("aop_admin_blocks").select("user_id",{count:"exact",head:true}),
admin.from("aop_phone_sessions").select("session_id",{count:"exact",head:true}).gt("expires_at",new Date().toISOString()),
admin.from("aop_phone_accounts").select("user_id",{count:"exact",head:true}),
admin.from("aop_legacy_accounts").select("user_id",{count:"exact",head:true}),
admin.from("aop_admin_audit").select("action,outcome,created_at").order("created_at",{ascending:false}).limit(20),admin.from("aop_username_accounts").select("username",{count:"exact",head:true})]);
if([users,blocks,sessions,phone,legacy,audit,total].some(x=>x.error))return out(503,{error:"Unable to load platform summary."});
const ids=(users.data||[]).map(x=>x.user_id);let blocked=new Set<string>();
if(ids.length){const br=await admin.from("aop_admin_blocks").select("user_id").in("user_id",ids);if(br.error)return out(503,{error:"Unable to load account status."});blocked=new Set((br.data||[]).map(x=>x.user_id));}
return out(200,{usernameCount:total.count||0,matchingCount:users.count||0,blockedCount:blocks.count||0,verifiedSessions:sessions.count||0,phoneMappings:phone.count||0,legacyMappings:legacy.count||0,page,users:(users.data||[]).map(x=>({id:x.user_id,username:x.username,active:x.active,createdAt:x.created_at,blocked:blocked.has(x.user_id)})),audit:audit.data||[]});
}
if(b.action!=="block"&&b.action!=="unblock")return out(400,{error:"Unknown action."});
if(!uuid(b.userId)||b.userId===actor)return out(400,{error:"Invalid target."});
const [target,targetOwner]=await Promise.all([admin.from("aop_username_accounts").select("user_id").eq("user_id",b.userId).maybeSingle(),admin.from("aop_admin_owners").select("user_id").eq("user_id",b.userId).maybeSingle()]);
if(target.error||targetOwner.error||!target.data||targetOwner.data)return out(403,{error:"Target is not a manageable public account."});
const logged=await admin.from("aop_admin_audit").insert({actor_id:actor,target_id:b.userId,action:b.action,outcome:"requested"}).select("id").single();
if(logged.error||!logged.data)return out(503,{error:"Audit unavailable; no change made."});
let ok=false;
try{
if(b.action==="block"){
const m=await admin.from("aop_admin_blocks").upsert({user_id:b.userId,blocked_by:actor});
if(m.error)throw Error("marker");
const r=await admin.from("aop_phone_sessions").delete().eq("user_id",b.userId);
const a=await admin.auth.admin.updateUserById(b.userId,{ban_duration:"876000h"});
if(r.error||a.error)throw Error("revoke");
}else{
const a=await admin.auth.admin.updateUserById(b.userId,{ban_duration:"none"});
if(a.error)throw Error("unban");
const r=await admin.from("aop_admin_blocks").delete().eq("user_id",b.userId);
if(r.error)throw Error("marker");
}
ok=true;
}catch{}
const auditResult=await admin.from("aop_admin_audit").update({outcome:ok?"success":"failed"}).eq("id",logged.data.id);
if(auditResult.error)return out(503,{error:"Audit completion could not be recorded. Refresh and check the account status."});
return ok?out(200,{ok:true}):out(503,{error:"Action not fully completed. Refresh to check status; protected records remain restricted when blocked."});
}catch{return out(503,{error:"Admin service unavailable."});}
});