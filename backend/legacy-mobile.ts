import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const SITE = "https://advocate-office-public-free.onrender.com";
const DESCOPE_ID = "Pcac13Nj0l6LnkFe46JkxFP7cgrtTzMZ";
const DESCOPE_API = "https://api.cac1.descope.com"; // account region Canada
const URL = Deno.env.get("SUPABASE_URL")!;
const SECRET = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(URL, SECRET, { auth: {persistSession:false, autoRefreshToken:false} });
const headers = {"Access-Control-Allow-Origin": SITE,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin","X-Content-Type-Options":"nosniff"};
const reply = (status:number, payload:object) => new Response(JSON.stringify(payload), {status,headers});
async function hash(value:string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b=>b.toString(16).padStart(2,"0")).join("");
}
const uuid = (v:unknown):v is string => typeof v==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const digest = (v:unknown):v is string => typeof v==="string" && /^[0-9a-f]{64}$/.test(v);

const validPhone = (v:unknown):v is string => typeof v==="string" && /^\+91[6-9][0-9]{9}$/.test(v);
async function descope(path:string, body:object) {
  const r = await fetch(DESCOPE_API+"/v1/auth/otp/"+path+"/sms",{
    method:"POST",headers:{"Authorization":"Bearer "+DESCOPE_ID,"Content-Type":"application/json","User-Agent":"AdvocateOfficePRO/1.0"},
    body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(15000),
  });
  const data=await r.json().catch(()=>({}));
  return {ok:r.ok,status:r.status,data};
}

Deno.serve(async req => {
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(req.method!=="POST" || req.headers.get("origin")!==SITE) return reply(403,{error:"Not permitted."});
  try {
    if((Number(req.headers.get("content-length"))||0)>24000) return reply(413,{error:"Request too large."});
    const raw=await req.text();
    if(raw.length>24000) return reply(413,{error:"Request too large."});
    const body = JSON.parse(raw);
    if(body.action==="begin"){
      if(!digest(body.verifier_hash)||!validPhone(body.phone)) return reply(400,{error:"Enter a valid Indian mobile number."});
      const old=await admin.from("aop_phone_accounts").select("user_id").eq("phone_e164",body.phone).maybeSingle();
      if(old.error)return reply(503,{error:"Login service temporarily unavailable."});
      if(!old.data)return reply(400,{error:"SMS is only for transfer of an existing mobile account. Create a username and password instead."});
      const named=await admin.from("aop_username_accounts").select("active").eq("user_id",old.data.user_id).maybeSingle();
      if(named.error)return reply(503,{error:"Login service temporarily unavailable."});
      if(named.data?.active)return reply(400,{error:"This office already uses username and password. Return to Sign In."});
      const legacy=null;
      const ip=(req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim().slice(0,128);
      const id=crypto.randomUUID();
      const phone=body.phone;
      const phoneHash=await hash(SECRET+"|phone|"+phone);
      const verifierHash=await hash(body.verifier_hash+"|"+phoneHash);
      const gate=await admin.rpc("aop_begin_descope_login",{p_id:id,p_verifier_hash:verifierHash,p_ip_hash:await hash(SECRET+"|"+ip),p_phone_hash:phoneHash,p_legacy_user_id:legacy});
      if(gate.error) return reply(503,{error:"Login service is temporarily unavailable."});
      if(!gate.data) return reply(429,{error:"Free SMS limit reached or too many requests. Wait before requesting another OTP."});
      const sent=await descope("signup-in",{loginId:phone});
      if(!sent.ok) return reply(sent.status===429?429:503,{error:"Could not send an SMS OTP. Please try again later."});
      return reply(200,{state:id,expires_in:180});
    }
    if(body.action!=="complete"||!uuid(body.state)||!digest(body.verifier)||!validPhone(body.phone)||typeof body.code!=="string"||!/^\d{6}$/.test(body.code)) {
      return reply(400,{error:"Enter the six-digit SMS OTP."});
    }
    const phone=body.phone;
    const phoneHash=await hash(SECRET+"|phone|"+phone);
    const verifierHash=await hash(await hash(body.verifier)+"|"+phoneHash);
    const attempt=await admin.rpc("aop_attempt_descope_login",{p_id:body.state,p_verifier_hash:verifierHash,p_phone_hash:phoneHash});
    if(attempt.error)return reply(503,{error:"Verification service unavailable."});
    if(!attempt.data)return reply(401,{error:"Verification expired or too many attempts. Request a new OTP."});
    // The OTP is verified by a direct TLS request to the specific Descope project.
    // A caller cannot supply a phone claim or provider token instead of a code.
    const verified=await descope("verify",{loginId:phone,code:body.code});
    if(!verified.ok)return reply(401,{error:"OTP rejected or expired. Please check the code."});
    const u=verified.data.user;
    if(!u||u.phone!==phone||u.verifiedPhone!==true||u.test===true||typeof verified.data.sessionJwt!=="string"||!verified.data.sessionJwt) {
      return reply(401,{error:"The OTP service did not confirm the mobile number securely."});
    }
    const claim=await admin.from("aop_phone_login_challenges").update({used_at:new Date().toISOString(),provider_token_hash:await hash(verified.data.sessionJwt)})
      .eq("id",body.state).eq("provider","descope").eq("verifier_hash",verifierHash).eq("phone_hash",phoneHash).is("used_at",null).gt("expires_at",new Date().toISOString())
      .select("legacy_user_id").maybeSingle();
    if(claim.error||!claim.data)return reply(401,{error:"Verification expired or already used. Request a new OTP."});
    const existing=await admin.from("aop_phone_accounts").select("user_id").eq("phone_e164",phone).maybeSingle();
    if(existing.error)return reply(503,{error:"Login service temporarily unavailable."});
    if(!existing.data)return reply(400,{error:"Create a username and password instead."});
    const uid=existing.data.user_id;
    const named=await admin.from("aop_username_accounts").select("active").eq("user_id",uid).maybeSingle();
    if(named.error)return reply(503,{error:"Login service temporarily unavailable."});
    if(named.data?.active)return reply(400,{error:"This office already uses username and password. Return to Sign In."});
    const account=await admin.auth.admin.getUserById(uid);
    if(account.error||!account.data.user?.email) return reply(503,{error:"Unable to open your office."});
    // A private server-generated magic link establishes a normal Supabase session. No email is sent.
    const link=await admin.auth.admin.generateLink({type:"magiclink",email:account.data.user.email});
    if(link.error||link.data.user?.id!==uid||!link.data.properties?.hashed_token) return reply(503,{error:"Unable to establish your session. Try again."});
    const authClient=createClient(URL,ANON,{auth:{persistSession:false,autoRefreshToken:false}});
    const token=await authClient.auth.verifyOtp({token_hash:link.data.properties.hashed_token,type:"email"});
    const session=token.data?.session;
    if(token.error||!session||session.user.id!==uid) return reply(503,{error:"Unable to establish your session. Try again."});
    // Only claims from Supabase's own HTTPS response are decoded, never untrusted client claims.
    const chunk=session.access_token.split(".")[1];
    const claims=JSON.parse(atob(chunk.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(chunk.length/4)*4,"=")));
    if(!uuid(claims.session_id)) return reply(503,{error:"Unable to establish your session."});
    const registered=await admin.from("aop_phone_sessions").insert({session_id:claims.session_id,user_id:uid});
    if(registered.error) return reply(503,{error:"Unable to secure your session. Try again."});
    return reply(200,{access_token:session.access_token,refresh_token:session.refresh_token});
  } catch {
    // Never log phone numbers, provider tokens, authentication links or Supabase sessions.
    return reply(503,{error:"Verification service is temporarily unavailable. Please try again."});
  }
});

