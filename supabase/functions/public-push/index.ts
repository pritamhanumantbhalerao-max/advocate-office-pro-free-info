import {createClient} from "npm:@supabase/supabase-js@2.120.1";
const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const sites=new Set(["https://advpro.in","https://www.advpro.in","https://advocate-office-public-free.onrender.com"]);
const provider=(v:unknown)=>{if(typeof v!=="string"||v.length>2000)return null;try{const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||u.search)return null;if(u.hostname==="fcm.googleapis.com"&&/^\/fcm\/send\/[A-Za-z0-9_:.~-]+$/.test(u.pathname))return u;if(u.hostname==="updates.push.services.mozilla.com"&&/^\/wpush\/v2\/[A-Za-z0-9_~.-]+$/.test(u.pathname))return u;return null;}catch{return null;}};
const enc=new TextEncoder();
const b64=(v:Uint8Array)=>btoa(String.fromCharCode(...v)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const bytes=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const pack=(v:unknown)=>b64(enc.encode(JSON.stringify(v)));
async function keys(){
 const old=await admin.from("aop_push_keys").select("public_key,private_key").eq("id",true).maybeSingle();
 if(old.error)throw Error();if(old.data)return old.data;
 const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]) as CryptoKeyPair;
 const row={id:true,public_key:b64(new Uint8Array(await crypto.subtle.exportKey("raw",pair.publicKey))),private_key:b64(new Uint8Array(await crypto.subtle.exportKey("pkcs8",pair.privateKey)))};
 const ins=await admin.from("aop_push_keys").insert(row);
 if(ins.error&&ins.error.code!=="23505")throw Error();
 const saved=await admin.from("aop_push_keys").select("public_key,private_key").eq("id",true).single();if(saved.error)throw Error();return saved.data;
}
async function notify(row:any,k:any){
 try{
 const u=provider(row.endpoint);if(!u)return "failed";
 const signing=await crypto.subtle.importKey("pkcs8",bytes(k.private_key),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const unsigned=pack({typ:"JWT",alg:"ES256"})+"."+pack({aud:u.origin,exp:Math.floor(Date.now()/1000)+3600,sub:"https://advpro.in/"});
 const sig=b64(new Uint8Array(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},signing,enc.encode(unsigned))));
 const r=await fetch(u.href,{method:"POST",headers:{Authorization:"vapid t="+unsigned+"."+sig+", k="+k.public_key,TTL:"3600",Urgency:"normal"},body:new Uint8Array(0),redirect:"manual",signal:AbortSignal.timeout(5000)});
 if(r.status===404||r.status===410){await admin.from("aop_push_subscriptions").delete().eq("id",row.id);return "expired";}
 return r.ok?"accepted":"failed";
 }catch{return "failed";}
}
Deno.serve(async req=>{
const origin=req.headers.get("origin")||"",allowed=sites.has(origin),headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info"};
if(allowed)headers["Access-Control-Allow-Origin"]=origin;
const out=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
if(req.method==="OPTIONS")return new Response(null,{status:allowed?204:403,headers});if(!allowed||req.method!=="POST")return out(403,{error:"Not permitted."});
try{
const raw=await req.text();if(raw.length>5000)return out(413,{error:"Request too large."});const b=JSON.parse(raw);
const token=req.headers.get("authorization")?.replace(/^Bearer /i,"");
if(!token)return out(401,{error:"Sign in first."});
const u=await admin.auth.getUser(token);if(u.error||!u.data.user)return out(401,{error:"Sign in again."});
const uid=u.data.user.id,c=JSON.parse(new TextDecoder().decode(bytes(token.split(".")[1])));
if(b.action==="overview"||b.action==="send"){
 const owner=await admin.from("aop_admin_owners").select("user_id").eq("user_id",uid).maybeSingle();
 if(owner.error||!owner.data||!u.data.user.email_confirmed_at||!Array.isArray(c.amr)||!c.amr.some((m:any)=>m.method==="password"))return out(403,{error:"Owner password sign-in required."});
 const guard=await admin.rpc("aop_owner_session_security",{p_user:uid,p_session:typeof c.session_id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.session_id)?c.session_id:null,p_aal:typeof c.aal==="string"?c.aal:"aal1"});
 if(guard.error||!guard.data?.active||guard.data.mfaRequired)return out(403,{error:"Active owner session and two-step verification required."});
 if(b.action==="overview"){
 const [n,d]=await Promise.all([admin.from("aop_push_subscriptions").select("id",{count:"exact",head:true}),admin.from("aop_push_dispatch").select("day,accepted,failed,expired,state,requested_at").order("requested_at",{ascending:false}).limit(5)]);
 if(n.error||d.error)throw Error();return out(200,{devices:n.count,dispatches:d.data,limit:100});}
 // Broadcast a fixed, content-free notification only to explicitly opted-in devices.
 const [subs,blocks]=await Promise.all([admin.from("aop_push_subscriptions").select("id,user_id,endpoint",{count:"exact"}).limit(101),admin.from("aop_admin_blocks").select("user_id").limit(10000)]);
 if(subs.error||blocks.error)throw Error();if((subs.count||0)>100)return out(409,{error:"Broadcast capacity exceeded; contact the platform operator to enable batched delivery."});
 const denied=new Set((blocks.data||[]).map(x=>x.user_id)),targets=(subs.data||[]).filter(x=>!denied.has(x.user_id));
 if(!targets.length)return out(409,{error:"No eligible opted-in devices yet."});
 const day=new Date(Date.now()+19800000).toISOString().slice(0,10);
 const dispatch=await admin.from("aop_push_dispatch").insert({day,actor_id:uid});if(dispatch.error){if(dispatch.error.code==="23505")return out(429,{error:"Only one announcement broadcast per calendar day (India)."});throw Error();}
 let tally={accepted:0,failed:0,expired:0};
 try{const k=await keys();for(let i=0;i<targets.length;i+=20){const result=await Promise.all(targets.slice(i,i+20).map(row=>notify(row,k)));for(const state of result)tally[state]++;}}
 catch{tally.failed=targets.length-tally.accepted-tally.expired;}
 const done=await admin.from("aop_push_dispatch").update({...tally,state:"complete"}).eq("day",day);if(done.error)return out(503,{error:"Dispatch ran but report could not be saved; do not retry today."});
 return out(200,tally);
}
if(typeof c.session_id!=="string"||! /^[0-9a-f-]{36}$/i.test(c.session_id))return out(401,{error:"Sign in again."});
const [verified,blocked]=await Promise.all([admin.from("aop_phone_sessions").select("session_id").eq("user_id",uid).eq("session_id",c.session_id).gt("expires_at",new Date().toISOString()).maybeSingle(),admin.from("aop_admin_blocks").select("user_id").eq("user_id",uid).maybeSingle()]);
if(verified.error||blocked.error||!verified.data||blocked.data)return out(403,{error:"Verified public office access required."});
if(b.action==="key"){const k=await keys();return out(200,{publicKey:k.public_key});}
const endpoint=provider(b.endpoint);if(!endpoint)return out(400,{error:"This browser push provider is not supported."});
if(b.action==="subscribe"){
 const existing=await admin.from("aop_push_subscriptions").select("id,user_id").eq("endpoint",endpoint.href).maybeSingle();if(existing.error)throw Error();
 if(existing.data&&existing.data.user_id!==uid)return out(409,{error:"This device was registered with another account. Unsubscribe from the browser and try again."});
 if(existing.data){const r=await admin.from("aop_push_subscriptions").update({updated_at:new Date().toISOString()}).eq("id",existing.data.id).eq("user_id",uid);if(r.error)throw Error();return out(200,{ok:true});}
 const count=await admin.from("aop_push_subscriptions").select("id",{count:"exact",head:true}).eq("user_id",uid);
 if(count.error)throw Error();if((count.count||0)>=5)return out(429,{error:"This account already has five registered devices."});
 // No payload keys are needed: only a fixed content-free signal is sent.
 const ins=await admin.from("aop_push_subscriptions").insert({user_id:uid,endpoint:endpoint.href,p256dh:"",auth_key:"",origin});if(ins.error)throw Error();return out(200,{ok:true});
}
if(b.action==="unsubscribe"){
 const r=await admin.from("aop_push_subscriptions").delete().eq("endpoint",endpoint.href).eq("user_id",uid);if(r.error)throw Error();return out(200,{ok:true});}
return out(400,{error:"Unknown action."});
}catch{return out(503,{error:"Push service temporarily unavailable."});}
});