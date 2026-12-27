// Billing is staged OFF until a verified merchant, live credentials, approved plan and webhook are tested.
const env=k=>Deno.env.get(k)||'';
const project=()=>env('SUPABASE_URL'),service=()=>env('SUPABASE_SERVICE_ROLE_KEY');
const sites=new Set(['https://advpro.in','https://www.advpro.in','https://advocate-office-public-free.onrender.com']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const subId=/^sub_[A-Za-z0-9]+$/,planId=/^plan_[A-Za-z0-9]+$/,payId=/^pay_[A-Za-z0-9]+$/;
const states=new Set(['created','authenticated','active','pending','halted','cancelled','completed','expired','paused']);
const credentialReady=()=>/^rzp_live_[A-Za-z0-9]+$/.test(env('AOP_RAZORPAY_KEY_ID'))&&!!env('AOP_RAZORPAY_KEY_SECRET')&&planId.test(env('AOP_RAZORPAY_PLAN_ID'))&&!!env('AOP_RAZORPAY_WEBHOOK_SECRET');
const collectionReady=()=>credentialReady()&&env('AOP_RAZORPAY_ENABLE_LIVE')==='true';
const restHeaders=()=>({apikey:service(),Authorization:'Bearer '+service(),'Content-Type':'application/json'});
async function db(path,method='GET',data,prefer){
 const r=await fetch(project()+'/rest/v1/'+path,{method,headers:{...restHeaders(),...(prefer?{Prefer:prefer}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!r.ok)throw Error('database_unavailable');const text=await r.text();return text?JSON.parse(text):null;
}
const rpc=(name,args={})=>db('rpc/'+name,'POST',args);
const statusFor=id=>rpc('aop_billing_status_for',{p_user:id});
const member=async id=>(await db('aop_billing_memberships?select=*&user_id=eq.'+id+'&limit=1'))[0]||null;
const patch=(id,data,extra='')=>db('aop_billing_memberships?user_id=eq.'+id+extra,'PATCH',{...data,updated_at:new Date().toISOString()});
const safeLink=value=>{try{const u=new URL(value);return u.protocol==='https:'&&['rzp.io','razorpay.com','api.razorpay.com','checkout.razorpay.com'].includes(u.hostname)?u.href:null}catch{return null}};
async function provider(path,method='GET',data){
 if(!credentialReady())throw Error('gateway_not_configured');
 const r=await fetch('https://api.razorpay.com/v1/'+path,{method,headers:{Authorization:'Basic '+btoa(env('AOP_RAZORPAY_KEY_ID')+':'+env('AOP_RAZORPAY_KEY_SECRET')),'Content-Type':'application/json'},...(data!==undefined?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!r.ok){const e=new Error('gateway_request_failed');e.definite=r.status>=400&&r.status<500&&r.status!==408&&r.status!==429;throw e}return r.json();
}
async function verifyMerchantPlan(){
 if(!credentialReady())return {plan_verified:false,plan_check:'credentials_missing'};
 try{
  const plan=await provider('plans/'+env('AOP_RAZORPAY_PLAN_ID'));
  const ok=plan.id===env('AOP_RAZORPAY_PLAN_ID')&&plan.period==='monthly'&&plan.interval===1&&plan.item?.amount===29900&&plan.item?.currency==='INR';
  return {plan_verified:ok,plan_check:ok?'verified':'plan_mismatch'};
 }catch{return {plan_verified:false,plan_check:'gateway_unreachable_or_rejected'}}
}
async function auth(req){
 let header=req.headers.get('authorization')||'';if(!/^Bearer [A-Za-z0-9_.-]+$/.test(header))return null;
 const r=await fetch(project()+'/auth/v1/user',{headers:{apikey:env('SUPABASE_ANON_KEY'),Authorization:header},signal:AbortSignal.timeout(8000)});
 if(!r.ok)return null;const u=await r.json();if(!uuid.test(u.id)||u.is_anonymous===true||u.banned_until&&Date.parse(u.banned_until)>Date.now())return null;
 let part=header.slice(7).split('.')[1];const claims=JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')));
 return {u,claims};
}
async function isAdmin(actor){
 if(!actor.u.email_confirmed_at||!Array.isArray(actor.claims.amr)||!actor.claims.amr.some(x=>x.method==='password')||!uuid.test(actor.claims.session_id||''))return false;
 const guard=await rpc('aop_owner_session_security',{p_user:actor.u.id,p_session:actor.claims.session_id,p_aal:typeof actor.claims.aal==='string'?actor.claims.aal:'aal1'});
 return guard?.active===true&&guard.mfaRequired===false;
}
async function validOffice(actor){
 const id=actor.u.id,session=actor.claims.session_id;
 if(!uuid.test(session||''))return false;
 const [sessions,blocked]=await Promise.all([db('aop_phone_sessions?select=session_id&user_id=eq.'+id+'&session_id=eq.'+session+'&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&limit=1'),db('aop_admin_blocks?select=user_id&user_id=eq.'+id+'&limit=1')]);
 return sessions.length===1&&!blocked.length;
}
async function sync(m){
 if(!m?.subscription_id||!subId.test(m.subscription_id)||!credentialReady())return;
 const id=m.subscription_id,sub=await provider('subscriptions/'+id);
 if(sub.id!==id||sub.plan_id!==env('AOP_RAZORPAY_PLAN_ID')||sub.notes?.aop_account!==m.user_id||!states.has(sub.status))throw Error('subscription_mismatch');
 // Never grant access for an authorization/token charge, pending invoice or a browser claim.
 const list=await provider('invoices?subscription_id='+id+'&count=25');
 if(!Array.isArray(list.items))throw Error('invoice_lookup_failed');
 let paid=null;
 const candidates=list.items.filter(i=>i.subscription_id===id&&i.status==='paid'&&i.currency==='INR'&&i.amount===29900&&i.amount_paid===29900&&i.amount_due===0&&payId.test(i.payment_id||'')&&Number.isSafeInteger(i.billing_start)&&Number.isSafeInteger(i.billing_end)&&i.billing_end>i.billing_start&&i.billing_start<=Math.floor(Date.now()/1000)+86400&&i.billing_end-i.billing_start<=35*86400&&i.billing_end>=Math.floor(Date.now()/1000)-40*86400).sort((a,b)=>b.billing_end-a.billing_end).slice(0,3);
 for(const invoice of candidates){
  const p=await provider('payments/'+invoice.payment_id);
  if(p.id===invoice.payment_id&&p.status==='captured'&&p.amount===29900&&p.currency==='INR'&&p.amount_refunded===0&&p.order_id===invoice.order_id){paid=new Date(invoice.billing_end*1000).toISOString();break}
 }
 await patch(m.user_id,{provider_status:sub.status,paid_through:paid,last_sync:new Date().toISOString(),checkout_url:safeLink(sub.short_url)||m.checkout_url},'&subscription_id=eq.'+id);
}
async function hmac(secret,body,sig){
 if(!/^[0-9a-f]{64}$/i.test(sig||''))return false;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const bytes=Uint8Array.from(sig.match(/../g).map(x=>parseInt(x,16)));
 return crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(body))
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'', headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS',...(sites.has(origin)?{'Access-Control-Allow-Origin':origin}:{})};
 const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!sites.has(origin))return reply(403,{error:'origin_not_allowed'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
 try{
  if(!project()||!service())return reply(503,{error:'service_unavailable'});
  const webhook=req.headers.get('x-razorpay-signature');
  if(webhook){
   if(!credentialReady())return reply(503,{error:'gateway_not_configured'});
   const raw=await req.text();if(raw.length>100000||!await hmac(env('AOP_RAZORPAY_WEBHOOK_SECRET'),raw,webhook))return reply(401,{error:'invalid_signature'});
   const event=JSON.parse(raw),id=event.payload?.subscription?.entity?.id;
   if(typeof event.event!=='string'||!event.event.startsWith('subscription.')||!subId.test(id||''))return reply(200,{ok:true});
   const row=(await db('aop_billing_memberships?select=*&subscription_id=eq.'+id+'&limit=1'))[0];
   if(row)await sync(row);return reply(200,{ok:true});
  }
  const actor=await auth(req);if(!actor)return reply(401,{error:'sign_in_required'});
  const raw=await req.text();if(raw.length>5000)return reply(413,{error:'request_too_large'});
  const body=JSON.parse(raw),uid=actor.u.id;
  if(String(body.action).startsWith('admin_')){
   if(!await isAdmin(actor))return reply(403,{error:'owner_access_required'});
   if(body.action==='admin_summary')return reply(200,{...(await rpc('aop_billing_admin_summary')),gateway_configured:credentialReady(),collection_enabled:collectionReady()});
   if(body.action==='admin_verify_gateway'){
    return reply(200,{...(await verifyMerchantPlan()),gateway_configured:credentialReady(),collection_enabled:collectionReady()});
   }
   if(body.action==='admin_set_billing'){
    if(typeof body.enabled!=='boolean'||body.confirm!==true)return reply(400,{error:'confirmation_required'});
    const cfg=(await db('aop_billing_config?select=enabled,launch_at&id=eq.true&limit=1'))[0];
    if(!cfg)return reply(503,{error:'billing_configuration_missing'});
    if(body.enabled){
     if(!collectionReady())return reply(409,{error:'live_switch_off'});
     if(body.webhook_verified!==true)return reply(409,{error:'webhook_confirmation_required'});
     const check=await verifyMerchantPlan();if(!check.plan_verified)return reply(409,{error:check.plan_check});
    }
    if(cfg.enabled===body.enabled)return reply(200,{enabled:cfg.enabled,launch_at:cfg.launch_at});
    const action=body.enabled?'billing_live_enabled':'billing_live_paused';
    await db('aop_admin_audit','POST',{actor_id:uid,target_id:uid,action,outcome:'requested'});
    const changed=await db('aop_billing_config?id=eq.true&enabled=eq.'+cfg.enabled,'PATCH',{enabled:body.enabled,...(body.enabled&&!cfg.launch_at?{launch_at:new Date().toISOString()}:{})},'return=representation');
    if(!Array.isArray(changed)||changed.length!==1)return reply(409,{error:'billing_state_changed_refresh'});
    await db('aop_admin_audit','POST',{actor_id:uid,target_id:uid,action,outcome:'success'}).catch(()=>{});
    return reply(200,{enabled:changed[0].enabled,launch_at:changed[0].launch_at});
   }
   if(body.action==='admin_accounts'){
    if(!Array.isArray(body.users)||body.users.length>25||body.users.some(x=>!uuid.test(x)))return reply(400,{error:'invalid_users'});
    const out=Object.fromEntries(await Promise.all(body.users.map(async id=>[id,await statusFor(id)])));return reply(200,{accounts:out});
   }
   if(body.action==='admin_grant_free'){
    if(!uuid.test(body.userId||'')||body.confirm!==true)return reply(400,{error:'invalid_target'});
    const outcome=await rpc('aop_billing_grant_lifetime',{p_user:body.userId});
    if(outcome==='granted')await db('aop_admin_audit','POST',{actor_id:uid,target_id:body.userId,action:'billing_lifetime_granted',outcome:'success'});
    return reply(200,{outcome});
   }
   return reply(400,{error:'unknown_action'});
  }
  if(!await validOffice(actor))return reply(403,{error:'verified_office_session_required'});
  let status=await statusFor(uid),m=await member(uid);
  const result=async()=>{status=await statusFor(uid);m=await member(uid);return {...status,gateway_configured:credentialReady(),checkout_available:collectionReady()&&status.enabled===true&&status.status!=='lifetime_free',has_subscription:!!m?.subscription_id,checkout_url:m?.provider_status==='created'?safeLink(m.checkout_url):null}};
  if(body.action==='status')return reply(200,await result());
  if(body.action==='refresh'){
   if(m?.subscription_id){if(!credentialReady())return reply(503,{error:'gateway_not_configured'});await sync(m)}
   return reply(200,await result());
  }
  if(body.action==='cancel'){
   if(!m?.subscription_id||!credentialReady()||body.confirm!==true)return reply(400,{error:'no_subscription_or_confirmation'});
   // Immediate cancellation ends future mandate charges; paid entitlement remains until verified paid invoice end.
   await provider('subscriptions/'+m.subscription_id+'/cancel','POST',{cancel_at_cycle_end:false});await sync(m);return reply(200,await result());
  }
  if(body.action!=='create'||body.accept!==true)return reply(400,{error:'confirmation_required'});
  if(!collectionReady()||status.enabled!==true)return reply(409,{error:'billing_not_live'});
  if(status.status==='lifetime_free'||status.status==='paid')return reply(409,{error:'no_new_subscription_required'});
  if(m?.subscription_id&&m.provider_status==='created'&&safeLink(m.checkout_url))return reply(200,await result());
  // Confirm exact merchant plan. No ad hoc amount or client-supplied plan/period.
  const plan=await provider('plans/'+env('AOP_RAZORPAY_PLAN_ID'));
  if(plan.id!==env('AOP_RAZORPAY_PLAN_ID')||plan.period!=='monthly'||plan.interval!==1||plan.item?.amount!==29900||plan.item?.currency!=='INR')return reply(409,{error:'merchant_plan_mismatch'});
  const reserved=await rpc('aop_billing_reserve',{p_user:uid});
  if(reserved!=='reserved')return reply(409,{error:'existing_or_pending_subscription'});
  try{
   const start=status.trial_end?Math.ceil(Date.parse(status.trial_end)/1000):0;
   // A valid future start follows the free trial. For a very near expiry wait for user to retry after expiry rather than charge early.
   if(start>Math.floor(Date.now()/1000)&&start-Math.floor(Date.now()/1000)<120){await patch(uid,{provider_status:'none'});return reply(409,{error:'trial_ending_soon'})}
   const s=await provider('subscriptions','POST',{plan_id:plan.id,quantity:1,total_count:120,customer_notify:1,...(start>Math.floor(Date.now()/1000)?{start_at:start}:{}),notes:{aop_account:uid}});
   if(!subId.test(s.id||'')||s.plan_id!==plan.id||!safeLink(s.short_url))throw Error('unknown_subscription_result');
   await patch(uid,{subscription_id:s.id,provider_status:states.has(s.status)?s.status:'created',checkout_url:safeLink(s.short_url),last_sync:new Date().toISOString()});
   return reply(200,await result());
  }catch(e){await patch(uid,{provider_status:e.definite?'none':'unknown'}).catch(()=>{});return reply(503,{error:'subscription_creation_review'})}
 }catch{return reply(503,{error:'billing_service_unavailable'})}
});