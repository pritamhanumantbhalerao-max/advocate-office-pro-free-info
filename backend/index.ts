import { createClient } from "npm:@supabase/supabase-js@2.120.1";
const SITE="https://advocate-office-public-free.onrender.com";
const URL=Deno.env.get("SUPABASE_URL")!, SECRET=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, ANON=Deno.env.get("SUPABASE_ANON_KEY")!;
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(URL,SECRET,options);
const headers={"Access-Control-Allow-Origin":SITE,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin","X-Content-Type-Options":"nosniff"};
const reply=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers});
const bad=()=>reply(401,{error:"Username or password is incorrect."});
const temporary=()=>reply(503,{error:"Login service temporarily unavailable. Please try again."});
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function normalize(v:unknown){return typeof v==="string"?v.trim().toLowerCase():"";}
const validName=(v:string)=>/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(v);
const validPassword=(v:unknown):v is string=>typeof v==="string"&&v.length>=12&&v.length<=128&&new TextEncoder().encode(v).length<=72;
const checkPassword=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=128&&new TextEncoder().encode(v).length<=72;
const randomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),b=>b.toString(16).padStart(2,"0")).join("");
async function hash(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");}
const recoveryHash=(code:string)=>hash(SECRET+"|aop-recovery|"+code);
function sessionId(token:string){
 const chunk=token.split(".")[1];
 if(!chunk)return null;
 const claims=JSON.parse(atob(chunk.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(chunk.length/4)*4,"=")));
 return uuid(claims.session_id)?claims.session_id:null;
}
async function gate(req:Request,action:string,who:string){
 const ip=(req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim().slice(0,128);
 const result=await admin.rpc("aop_password_gate",{p_action:action,p_ip_hash:await hash(SECRET+"|ip|"+ip),p_name_hash:await hash(SECRET+"|user|"+who)});
 if(result.error)throw Error("gate");
 return result.data===true;
}
const rate=()=>reply(429,{error:"Too many attempts. Wait before trying again."});
async function current(req:Request){
 const token=req.headers.get("authorization")?.replace(/^Bearer /i,"");
 if(!token)return null;
 const r=await admin.auth.getUser(token);
 if(r.error||!r.data.user)return null;
 const sid=sessionId(token);
 if(!sid)return null;
 const v=await admin.from("aop_phone_sessions").select("session_id").eq("session_id",sid).eq("user_id",r.data.user.id).gt("expires_at",new Date().toISOString()).maybeSingle();
 if(v.error||!v.data)return null;
 return {user:r.data.user,token,sid};
}
async function registerSession(session:any,uid:string){
 if(!session||session.user.id!==uid)return null;
 const sid=sessionId(session.access_token);
 if(!sid)return null;
 const r=await admin.from("aop_phone_sessions").upsert({session_id:sid,user_id:uid},{onConflict:"session_id",ignoreDuplicates:true});
 if(r.error)return null;
 return {access_token:session.access_token,refresh_token:session.refresh_token};
}
async function signin(email:string,password:string,uid:string){
 const cli=createClient(URL,ANON,options);
 const s=await cli.auth.signInWithPassword({email,password});
 if(s.error||!s.data.session||s.data.user?.id!==uid)return null;
 return registerSession(s.data.session,uid);
}
async function lookup(username:string){
 const q=await admin.from("aop_username_accounts").select("username,user_id,recovery_hash,active").eq("username",username).maybeSingle();
 if(q.error)throw Error("lookup");
 return q.data;
}
async function account(uid:string){
 const q=await admin.auth.admin.getUserById(uid);
 return q.error?null:q.data.user;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST"||req.headers.get("origin")!==SITE)return reply(403,{error:"Not permitted."});
 try{
  if(Number(req.headers.get("content-length"))>16000)return reply(413,{error:"Request too large."});
  const raw=await req.text();if(raw.length>16000)return reply(413,{error:"Request too large."});
  const b=JSON.parse(raw);
  if(!b||typeof b!=="object")return reply(400,{error:"Invalid request."});
  if(b.action==="status"){
   const c=await current(req);if(!c)return reply(401,{error:"Sign in again."});
   const r=await admin.from("aop_username_accounts").select("username,active").eq("user_id",c.user.id).maybeSingle();
   if(r.error)return temporary();
   return reply(200,{username:r.data?.active?r.data.username:null});
  }
  if(b.action==="legacy"){
   const email=normalize(b.email);
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!checkPassword(b.password))return bad();
   if(!await gate(req,"legacy",email))return rate();
   const cli=createClient(URL,ANON,options);
   const s=await cli.auth.signInWithPassword({email,password:b.password});
   if(s.error||!s.data.session||!s.data.user)return bad();
   const uid=s.data.user.id;
   const [l,p,n]=await Promise.all([admin.from("aop_legacy_accounts").select("user_id").eq("user_id",uid).maybeSingle(),admin.from("aop_phone_accounts").select("user_id").eq("user_id",uid).maybeSingle(),admin.from("aop_username_accounts").select("user_id").eq("user_id",uid).maybeSingle()]);
   if(l.error||p.error||n.error)return temporary();
   // Do not let an old email credential bypass phone ownership or a newer username.
   if(!l.data||p.data||n.data)return bad();
   const session=await registerSession(s.data.session,uid);
   return session?reply(200,session):temporary();
  }
  const username=normalize(b.username);
  if(!validName(username))return reply(400,{error:"Choose a username of 3–32 letters, digits, underscores, hyphens or dots."});
  if(b.action==="login"){
   if(!checkPassword(b.password))return bad();
   if(!await gate(req,"login",username))return rate();
   const m=await lookup(username);
   if(!m?.active)return bad();
   const u=await account(m.user_id);if(!u?.email)return bad();
   const session=await signin(u.email,b.password,m.user_id);
   return session?reply(200,session):bad();
  }
  if(!validPassword(b.password))return reply(400,{error:"Use a password of at least 12 characters and at most 72 UTF-8 bytes."});
  if(b.action==="signup"){
   if(!await gate(req,"signup",username))return rate();
   if(await lookup(username))return reply(409,{error:"Username is unavailable. Choose another."});
   const recovery_code=randomCode();
   const email="username-"+crypto.randomUUID()+"@users.advocate-office-public-free.onrender.com";
   const u=await admin.auth.admin.createUser({email,password:b.password,email_confirm:true,app_metadata:{account_origin:"username_password"},user_metadata:{display_name:username}});
   if(u.error||!u.data.user)return temporary();
   const uid=u.data.user.id;
   const added=await admin.from("aop_username_accounts").insert({username,user_id:uid,recovery_hash:await recoveryHash(recovery_code),active:true});
   if(added.error){
    // This account was just made here and has never obtained an office session.
    await admin.auth.admin.deleteUser(uid);
    return added.error.code==="23505"?reply(409,{error:"Username is unavailable. Choose another."}):temporary();
   }
   const session=await signin(email,b.password,uid);
   return reply(200,{created:true,recovery_code,...(session||{})});
  }
  if(b.action==="convert"){
   const c=await current(req);if(!c)return reply(401,{error:"Open your existing verified account first."});
   if(!await gate(req,"convert",c.user.id))return rate();
   const existing=await admin.from("aop_username_accounts").select("username,active,created_at,recovery_hash").eq("user_id",c.user.id).maybeSingle();
   if(existing.error)return temporary();
   if(existing.data?.active)return reply(409,{error:"This office already has a username. Use Sign In."});
   const recovery_code=randomCode(), rh=await recoveryHash(recovery_code);
   if(existing.data){
    if(existing.data.username!==username)return reply(409,{error:"Continue with your previously reserved username."});
    if(Date.now()-Date.parse(existing.data.created_at)<120000)return reply(409,{error:"Account conversion is in progress. Wait two minutes before retrying."});
    const update=await admin.from("aop_username_accounts").update({recovery_hash:rh,created_at:new Date().toISOString()}).eq("user_id",c.user.id).eq("active",false).eq("recovery_hash",existing.data.recovery_hash).select("username").maybeSingle();
    if(update.error||!update.data)return temporary();
   }else{
    const inserted=await admin.from("aop_username_accounts").insert({username,user_id:c.user.id,recovery_hash:rh,active:false});
    if(inserted.error)return inserted.error.code==="23505"?reply(409,{error:"Username is unavailable. Choose another."}):temporary();
   }
   // Preserve the Supabase user ID and existing office record. Password goes only to Supabase Auth.
   const changed=await admin.auth.admin.updateUserById(c.user.id,{password:b.password});
   if(changed.error){
    await admin.from("aop_username_accounts").delete().eq("user_id",c.user.id).eq("active",false).eq("recovery_hash",rh);
    return temporary();
   }
   const activate=await admin.from("aop_username_accounts").update({active:true}).eq("user_id",c.user.id).eq("recovery_hash",rh).eq("active",false).select("username").maybeSingle();
   if(activate.error||!activate.data)return temporary();
   const session=c.user.email?await signin(c.user.email,b.password,c.user.id):null;
   return reply(200,{created:true,recovery_code,...(session||{})});
  }
  if(b.action==="recover"){
   if(!await gate(req,"recover",username))return rate();
   const code=normalize(b.recovery_code).replace(/[\s-]/g,"");
   if(!/^[a-f0-9]{40}$/.test(code))return reply(401,{error:"Username or recovery code is incorrect."});
   const m=await lookup(username), old=await recoveryHash(code);
   if(!m?.active||m.recovery_hash!==old)return reply(401,{error:"Username or recovery code is incorrect."});
   const u=await account(m.user_id);if(!u?.email)return temporary();
   const recovery_code=randomCode(), rh=await recoveryHash(recovery_code);
   const claim=await admin.from("aop_username_accounts").update({recovery_hash:rh}).eq("username",username).eq("recovery_hash",old).eq("active",true).select("user_id").maybeSingle();
   if(claim.error||!claim.data)return reply(401,{error:"Username or recovery code is incorrect."});
   const changed=await admin.auth.admin.updateUserById(m.user_id,{password:b.password});
   if(changed.error){
    await admin.from("aop_username_accounts").update({recovery_hash:old}).eq("username",username).eq("recovery_hash",rh);
    return temporary();
   }
   // Revoke all app-authorized sessions following recovery; old tokens cannot access office records.
   const revoked=await admin.from("aop_phone_sessions").delete().eq("user_id",m.user_id);
   if(revoked.error)return temporary();
   const cli=createClient(URL,ANON,options);
   const s=await cli.auth.signInWithPassword({email:u.email,password:b.password});
   if(s.data.session&&s.data.user?.id===m.user_id)await admin.auth.admin.signOut(s.data.session.access_token,"global");
   const session=await signin(u.email,b.password,m.user_id);
   return reply(200,{created:true,recovery_code,...(session||{})});
  }
  return reply(400,{error:"Invalid request."});
 }catch{return temporary();}
});
