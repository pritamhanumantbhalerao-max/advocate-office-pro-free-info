// Fee receipt dispatcher: off until the owner configures approved sender templates and explicitly enables it.
// AOP_FEE_OWNER_ID permits one authorized pilot account, never shared with public users.
const env=(name)=>Deno.env.get(name)||'';
const origins=new Set(['https://advpro.in','https://www.advpro.in','https://advocate-office-public-free.onrender.com']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const channelMap={whatsapp:['whatsapp'],sms:['sms'],both:['whatsapp','sms']};
const money=v=>Number.isFinite(v)&&v>=0&&v<=1e9?Math.round(v*100)/100:null;
const short=(v,max)=>String(v??'').replace(/[\r\n\t]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const post=(url,headers,body)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(12000),redirect:'error'});
const restHeaders=()=>({apikey:env('SUPABASE_SERVICE_ROLE_KEY'),Authorization:'Bearer '+env('SUPABASE_SERVICE_ROLE_KEY')});
const configured=uid=>({
 whatsapp:env('AOP_FEE_MESSAGING_ENABLED')==='true'&&uid===env('AOP_FEE_OWNER_ID')&&!!env('AOP_FEE_WA_TOKEN')&&/^\d+$/.test(env('AOP_FEE_WA_PHONE_ID'))&&/^v\d+\.\d+$/.test(env('AOP_FEE_WA_GRAPH_VERSION'))&&/^[a-z0-9_]+$/.test(env('AOP_FEE_WA_TEMPLATE'))&&/^[a-z]{2}(_[A-Z]{2})?$/.test(env('AOP_FEE_WA_LANGUAGE')),
 sms:env('AOP_FEE_MESSAGING_ENABLED')==='true'&&uid===env('AOP_FEE_OWNER_ID')&&!!env('AOP_FEE_MSG91_KEY')&&/^[a-zA-Z0-9_-]+$/.test(env('AOP_FEE_MSG91_FLOW_ID'))
});
const number=v=>{let s=String(v||'').trim();if(!/^\+?[\d\s().-]+$/.test(s))return '';s=s.replace(/\D/g,'');if(s.length===10)s='91'+s;if(s.startsWith('00'))s=s.slice(2);return /^91[6-9]\d{9}$/.test(s)?s:''};
async function delivery(channel,phone,inv,event){
 try {
  const invoice=short(inv.number,28), amount=event.amount.toFixed(2),received=event.received.toFixed(2),due=event.due.toFixed(2);
  let res;
  if(channel==='whatsapp'){
   res=await post('https://graph.facebook.com/'+env('AOP_FEE_WA_GRAPH_VERSION')+'/'+env('AOP_FEE_WA_PHONE_ID')+'/messages',{Authorization:'Bearer '+env('AOP_FEE_WA_TOKEN')},{messaging_product:'whatsapp',recipient_type:'individual',to:phone,type:'template',template:{name:env('AOP_FEE_WA_TEMPLATE'),language:{code:env('AOP_FEE_WA_LANGUAGE')},components:[{type:'body',parameters:[invoice,amount,received,due].map(text=>({type:'text',text}))}]}});
  }else{
   res=await post('https://api.msg91.com/api/v5/flow/',{authkey:env('AOP_FEE_MSG91_KEY')},{flow_id:env('AOP_FEE_MSG91_FLOW_ID'),recipients:[{mobiles:phone,VAR1:invoice,VAR2:amount,VAR3:due}]});
  }
  const out=await res.json().catch(()=>null);
  if(res.ok&&(channel==='whatsapp'?typeof out?.messages?.[0]?.id==='string':out?.type==='success'))return 'accepted';
  return res.status>=400&&res.status<500&&res.status!==429?'rejected':out?.type==='error'?'rejected':'unknown';
 }catch{return 'unknown'}
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'', headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS',...(origins.has(origin)?{'Access-Control-Allow-Origin':origin}:{})};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!origins.has(origin))return reply(403,{error:'origin_not_allowed'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9_.-]+$/.test(auth))return reply(401,{error:'sign_in_required'});
 try{
  const root=env('SUPABASE_URL'), token=env('SUPABASE_ANON_KEY');
  if(!root||!token||!env('SUPABASE_SERVICE_ROLE_KEY'))return reply(503,{error:'not_configured'});
  const userResponse=await fetch(root+'/auth/v1/user',{headers:{apikey:token,Authorization:auth},signal:AbortSignal.timeout(8000)});
  if(!userResponse.ok)return reply(401,{error:'sign_in_required'});
  const account=await userResponse.json(),uid=account.id;
  if(!uuid.test(uid)||account.is_anonymous===true||account.banned_until&&Date.parse(account.banned_until)>Date.now())return reply(403,{error:'account_unavailable'});
  if(Number(req.headers.get('content-length')||0)>2048)return reply(413,{error:'bad_request'});
  const raw=await req.text();if(raw.length>2048)return reply(413,{error:'bad_request'});
  const body=JSON.parse(raw),ready=configured(uid);
  if(body.action==='status')return reply(200,{ready});
  if(body.action!=='send'||typeof body.invoiceId!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(body.invoiceId)||!uuid.test(body.eventId||''))return reply(400,{error:'bad_request'});
  if(!ready.whatsapp&&!ready.sms)return reply(200,{results:{},error:'provider_not_configured'});
  const state=await fetch(root+'/rest/v1/practice_state?select=data&user_id=eq.'+uid+'&limit=1',{headers:restHeaders(),signal:AbortSignal.timeout(8000)});
  if(!state.ok)return reply(503,{error:'office_unavailable'});
  const data=(await state.json())[0]?.data,inv=data?.invoices?.find(v=>v.id===body.invoiceId),event=inv?.lastPaymentReceipt;
  if(!inv||!event||event.id!==body.eventId||!uuid.test(event.id)||!Number.isFinite(Date.parse(event.at))||Date.now()-Date.parse(event.at)>10*60*1000||Date.parse(event.at)>Date.now()+120000)return reply(409,{error:'payment_not_current'});
  const phone=number(inv.phone),consent=inv.feeMessageConsent;
  if(!phone||!consent||consent.phone!==phone||!Number.isFinite(Date.parse(consent.at)))return reply(400,{error:'valid_client_consent_required'});
  const mode=data.settings?.feeReceiptMode,channels=channelMap[mode]||[];
  if(!channels.length)return reply(200,{results:{}});
  if(!Number.isFinite(event.amount)||event.amount<=0||money(event.amount)!==event.amount||money(event.received)!==event.received||money(event.due)!==event.due||money(Number(inv.received))!==event.received||money(Number(inv.due))!==event.due||event.amount>event.received||money(event.received+event.due)!==money(Number(inv.total))||!short(inv.number,28))return reply(400,{error:'invalid_receipt'});
  const results={};
  for(const channel of channels){
   if(!ready[channel]){results[channel]='not_configured';continue;}
   const claim=await post(root+'/rest/v1/rpc/claim_fee_receipt_delivery',restHeaders(),{p_user:uid,p_invoice:inv.id,p_event:event.id,p_channel:channel});
   if(!claim.ok){results[channel]='unavailable';continue;}
   const claimed=await claim.json();
   if(claimed!=='reserved'){results[channel]=claimed==='claimed'?'unknown':claimed;continue;}
   const result=await delivery(channel,phone,inv,event);
   try{
    await fetch(root+'/rest/v1/fee_receipt_delivery?user_id=eq.'+uid+'&event_id=eq.'+event.id+'&channel=eq.'+channel,{method:'PATCH',headers:{...restHeaders(),'Content-Type':'application/json'},body:JSON.stringify({status:result}),signal:AbortSignal.timeout(8000)});
   }catch{}
   results[channel]=result;
  }
  return reply(200,{results});
 }catch{return reply(503,{error:'temporarily_unavailable'})}
});