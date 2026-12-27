const BASE="https://webapi.ecourtsindia.com/api/partner";
const project=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const apiKey=Deno.env.get("ECOURTS_API_KEY")||"";
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path,method="GET",body=null){
 const r=await fetch(project+"/rest/v1/"+path,{method,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"return=representation"},...(body===null?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("Database request failed");
 return r.status===204?null:await r.json();
}
const rpc=(name,body={})=>db("rpc/"+name,"POST",body);
async function provider(path,method="GET",body=null){
 const r=await fetch(BASE+path,{method,headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},...(body===null?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("Provider request failed");
 const json=await r.json();if(!json?.data)throw Error("Invalid provider response");return json.data;
}
function ist(){const d=new Date(Date.now()+330*60000);return {day:d.toISOString().slice(0,10),minutes:d.getUTCHours()*60+d.getUTCMinutes()}}
function validDate(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
function confirmedDate(data,cnr,day){const c=data?.courtCaseData;if(!c||c.cnr!==cnr||c.caseStatus!=="PENDING"||!validDate(c.nextHearingDate)||c.nextHearingDate<=day)return null;return c.nextHearingDate}
const jobPath=(day,cnr,state)=>"aop_court_sync_jobs?run_day=eq."+day+"&cnr=eq."+cnr+"&state=eq."+state;
async function change(day,cnr,from,to,finish=false){return await db(jobPath(day,cnr,from),"PATCH",{state:to,...(finish?{finished_at:new Date().toISOString()}:{})})}
Deno.serve(async req=>{
 if(req.method!=="POST")return reply({error:"method"},405);
 const token=req.headers.get("x-court-sync-token")||"";
 if(!/^[a-f0-9]{64}$/.test(token)||!project||!service)return reply({error:"unauthorized"},401);
 try{
  if(await rpc("aop_court_sync_auth",{p_token:token})!==true)return reply({error:"unauthorized"},401);
  const input=await req.json().catch(()=>({}));
  if(input?.readiness===true){const config=(await db("aop_court_sync_config?id=eq.true&select=enabled,free_budget_paise,trial_expires_at"))?.[0];return reply({status:"readiness",provider_key_configured:Boolean(apiKey),enabled:Boolean(config?.enabled),free_budget_verified:Boolean(config?.trial_expires_at&&Date.parse(config.trial_expires_at)>Date.now()&&config.free_budget_paise>=200)})}
  const {day,minutes}=ist();
  if(minutes<1140||minutes>1165)return reply({status:"outside_schedule"});
  const cfg=(await db("aop_court_sync_config?id=eq.true&select=enabled,trial_expires_at"))?.[0];
  if(!cfg?.enabled||!cfg.trial_expires_at||Date.parse(cfg.trial_expires_at)<=Date.now())return reply({status:"paused_free_credit_not_verified"});
  if(!apiKey)return reply({status:"missing_provider_key"});
  let claimed=0,updated=0,failed=0,queued=0;
  if(minutes<1145){
   const cnrs=await rpc("aop_court_sync_claim");claimed=cnrs?.length||0;
   await Promise.all((cnrs||[]).map(async cnr=>{
    try{const data=await provider("/case/"+cnr+"/refresh","POST");
     if(data?.cnr!==cnr||data?.status!=="QUEUED")throw Error("Unconfirmed refresh");
     await change(day,cnr,"reserved","queued");queued++;
    }catch{await change(day,cnr,"reserved","failed",true);failed++}
   }));
  }else{
   const jobs=await db("aop_court_sync_jobs?run_day=eq."+day+"&state=eq.queued&select=cnr,reserved_at");
   if(jobs?.length){
    const result=await provider("/case/bulk-refresh-status","POST",{cnrs:jobs.map(j=>j.cnr)});
    for(const j of jobs){
     const s=result?.results?.find(x=>x.cnr===j.cnr);if(!s)continue;
     const reqAt=Date.parse(s.requestedAt),reserved=Date.parse(j.reserved_at);
     if(!Number.isFinite(reqAt)||reqAt<reserved-120000||reqAt>Date.now()+60000)continue;
     if(s.status==="FAILED"){await change(day,j.cnr,"queued","failed",true);failed++;continue}
     if(s.status!=="COMPLETED"||!Number.isFinite(Date.parse(s.completedAt))||Date.parse(s.completedAt)<reqAt)continue;
     const lock=await change(day,j.cnr,"queued","detail_started");if(!lock?.length)continue;
     try{const detail=await provider("/case/"+j.cnr);
      const next=confirmedDate(detail,j.cnr,day);
      if(!next){await change(day,j.cnr,"detail_started","not_confirmed",true);continue}
      updated+=Number(await rpc("aop_court_sync_apply",{p_cnr:j.cnr,p_day:day,p_next:next}))||0;
     }catch{await change(day,j.cnr,"detail_started","failed",true);failed++}
    }
   }
  }
  return reply({status:"ok",claimed,queued,updated,failed});
 }catch{return reply({status:"failed_safe"},500)}
});