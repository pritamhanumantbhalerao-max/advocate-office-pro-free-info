import {createClient} from "npm:@supabase/supabase-js@2.120.1";
import {reminderCounts} from "./reminder-counts.ts";
const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const TABLE="aop_native_reminder_devices",origins=new Set(["https://advpro.in","https://www.advpro.in","https://advocate-office-public-free.onrender.com"]);
const enc=new TextEncoder();
const validToken=(x:unknown):x is string=>typeof x==="string"&&/^[A-Za-z0-9_-]{43}$/.test(x);
const hash=async(t:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(t))),x=>x.toString(16).padStart(2,"0")).join("");
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function claim(token:string){try{const part=token.split(".")[1];return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"=")),c=>c.charCodeAt(0))));}catch{return {}}}
async function session(uid:string,sid:string){const [v,b]=await Promise.all([admin.from("aop_phone_sessions").select("expires_at").eq("user_id",uid).eq("session_id",sid).gt("expires_at",new Date().toISOString()).maybeSingle(),admin.from("aop_admin_blocks").select("user_id").eq("user_id",uid).maybeSingle()]);if(v.error||b.error)throw Error("lookup");return v.data&&!b.data?v.data.expires_at:null}
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin"),allowed=!!origin&&origins.has(origin);
 const headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type"};
 if(allowed)headers["Access-Control-Allow-Origin"]=origin!;
 const res=(code:number,data:unknown)=>new Response(JSON.stringify(data),{status:code,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:allowed?204:403,headers});
 if(req.method!=="POST"||(origin&&!allowed))return res(403,{error:"Not permitted"});
 try{
  const len=Number(req.headers.get("content-length")||0);if(len>4096)return res(413,{error:"Request too large"});
  const raw=await req.text();if(raw.length>4096)return res(413,{error:"Request too large"});
  let b:any;try{b=JSON.parse(raw)}catch{return res(400,{error:"Invalid request"})}
  if(!b||typeof b!=="object")return res(400,{error:"Invalid request"});
  const bearer=req.headers.get("authorization")?.replace(/^Bearer /i,"")||"";
  if(b.action==="enroll"){
   if(!allowed||!validToken(b.deviceToken))return res(400,{error:"Open your signed-in office"});
   if(!bearer)return res(401,{error:"Sign in first"});
   const auth=await admin.auth.getUser(bearer);if(auth.error||!auth.data.user)return res(401,{error:"Sign in again"});
   const uid=auth.data.user.id,sid=claim(bearer).session_id;if(!uuid(sid))return res(401,{error:"Sign in again"});
   const exp=await session(uid,sid);if(!exp)return res(403,{error:"Active office access required"});
   const token_hash=await hash(b.deviceToken),now=new Date().toISOString(),expires_at=new Date(Math.min(Date.parse(exp),Date.now()+30*86400000)).toISOString();
   const old=await admin.from(TABLE).select("user_id").eq("token_hash",token_hash).maybeSingle();if(old.error)throw Error("lookup");
   if(old.data&&old.data.user_id!==uid)return res(409,{error:"Device belongs to another account"});
   if(old.data){const up=await admin.from(TABLE).update({session_id:sid,expires_at,renewed_at:now}).eq("token_hash",token_hash).eq("user_id",uid);if(up.error)throw Error("renew");}
   else{
    const count=await admin.from(TABLE).select("token_hash",{head:true,count:"exact"}).eq("user_id",uid).gt("expires_at",now);if(count.error)throw Error("count");if((count.count||0)>=5)return res(429,{error:"Five active reminder devices already registered"});
    const ins=await admin.from(TABLE).insert({token_hash,user_id:uid,session_id:sid,expires_at});if(ins.error)throw Error("insert");
   }
   return res(200,{ok:true});
  }
  if(!validToken(bearer))return res(401,{error:"Device not enrolled"});
  const token_hash=await hash(bearer),record=await admin.from(TABLE).select("user_id,session_id,expires_at").eq("token_hash",token_hash).maybeSingle();
  if(record.error)throw Error("lookup");if(!record.data)return res(401,{error:"Device reminder registration expired"});
  if(b.action==="revoke"){const r=await admin.from(TABLE).delete().eq("token_hash",token_hash);if(r.error)throw Error("revoke");return res(200,{ok:true})}
  if(b.action!=="counts")return res(400,{error:"Invalid request"});
  if(Date.parse(record.data.expires_at)<=Date.now()||!await session(record.data.user_id,record.data.session_id)){return res(401,{error:"Office access expired"})}
  const row=await admin.from("practice_state").select("data").eq("user_id",record.data.user_id).maybeSingle();if(row.error)throw Error("office");
  return res(200,reminderCounts(row.data?.data||{}));
 }catch{return res(503,{error:"Daily reminders unavailable"});}
});
