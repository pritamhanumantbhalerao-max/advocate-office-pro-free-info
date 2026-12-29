// Server grants access. A checkout return or a local device date never grants it.
(() => {
 "use strict";
 const renewal="/renew.html";
 function allowed(s,uid){
   if(!uid || s?.account_id!==uid || s.can_write!==true)return false;
   if(s.status==="lifetime_free"||s.status==="prelaunch_free")return true;
   const end=s.status==="trial"?s.trial_end:s.status==="paid"?s.paid_through:null;
   return !!end && Date.parse(end)>Date.parse(s.server_time);
 }
 async function status(client){
   const ctl=new AbortController(), timeout=setTimeout(()=>ctl.abort(),15000);
   let result;
   try{result=await client.rpc("aop_my_office_access").abortSignal(ctl.signal)}
   finally{clearTimeout(timeout)}
   if(result.error||!result.data)throw Error("Unable to verify access. Retry. / प्रवेश तपासता आला नाही.");
   return result.data;
 }
 async function start(client,uid){
   let stopped=false,timer,expiry,deadline=Infinity,wallEnd=Infinity,last=0,checking;
   function close(){
     if(stopped)return;
     stopped=true;clearTimeout(expiry);
     clearTimeout(timer);
     document.documentElement.style.visibility="hidden";
     document.body.inert=true;
     document.body.classList.add("locked");
     window.aopOfficeReady=false;
     location.replace(renewal);
   }
   function due(){return performance.now()>=deadline || Date.now()>=wallEnd}
   async function verify(){
     if(stopped)return false;
     const at=performance.now(),wall=Date.now();
     try{
       const s=await status(client);
       if(stopped)return false;
       if(!allowed(s,uid)){close();return false}
       const end=s.status==="trial"?s.trial_end:s.status==="paid"?s.paid_through:null;
       const duration=end?Date.parse(end)-Date.parse(s.server_time):Infinity;
       deadline=at+duration;wallEnd=wall+duration;last=at;
       if(due()){close();return false}
       clearTimeout(timer);
       clearTimeout(expiry);
       if(Number.isFinite(deadline)){
         const expire=()=>{if(due())close();else expiry=setTimeout(expire,Math.min(86400000,deadline-performance.now()))};
         expire();
       }
       timer=setTimeout(recheck,900000);
       return true;
     }catch{
       if(!last||due()){close();return false}
       clearTimeout(timer);
       timer=setTimeout(recheck,Math.min(60000,deadline-performance.now()));
       return false;
     }
   }
   function recheck(){
     if(stopped)return;
     if(due()){close();return}
     if(!checking)checking=verify().finally(()=>{checking=null});
   }
   if(!await verify())return null;
   const resume=()=>{if(due()||performance.now()-last>60000)recheck()};
   window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();else resume()});
   window.addEventListener("pagehide",e=>{if(e.persisted)document.documentElement.style.visibility="hidden"});
   document.addEventListener("visibilitychange",()=>{if(!document.hidden)resume()});
   window.addEventListener("focus",resume);
   window.addEventListener("online",recheck);
   for(const event of ["pointerdown","keydown","click","submit"])window.addEventListener(event,e=>{
     if(stopped||due()){e.preventDefault();e.stopImmediatePropagation();close()}
   },true);
   return ()=>{if(due())close();return !stopped};
 }
 window.AOPEntitlement={start,status,allowed};
})();