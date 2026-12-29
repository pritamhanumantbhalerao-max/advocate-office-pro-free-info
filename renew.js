(() => {
 "use strict";
 const $=id=>document.getElementById(id), client=window.officeSupabase, gate=window.AOPEntitlement;
 let uid,ended=false,poll,checking=false,turn=0;
 const signIn=()=>{ended=true;clearInterval(poll);location.replace("/login.html?mode=reauth")};
 client.auth.onAuthStateChange((event,s)=>{
   if(event==="SIGNED_OUT" || (uid&&s&&s.user.id!==uid))signIn();
 });
 async function check(){
   if(checking||ended)return;
   checking=true;
   try{
     const {data,error}=await client.auth.getSession();
     if(error||!data.session){signIn();return}
     if(uid&&data.session.user.id!==uid){signIn();return}
     uid=data.session.user.id;
     const s=await gate.status(client);
     if(ended||s.account_id!==uid)return;
     if(gate.allowed(s,uid)){ended=true;clearInterval(poll);location.replace("/office.html");return}
     if(s.status!=="expired")throw Error();
     $("fee").hidden=false;
     $("exportOffice").disabled=false;
   }catch{
     $("exportOffice").disabled=true;
     $("exportNote").textContent="Access check unavailable. Refresh to retry. / प्रवेश तपासता आला नाही. पुन्हा प्रयत्न करा.";
   }finally{checking=false}
 }
 window.addEventListener("aop:billing-status",check);
 window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)check()});
 window.addEventListener("focus",check);
 window.addEventListener("online",check);
 $("aopSubRefresh").addEventListener("click",check);
 poll=setInterval(()=>{if(++turn>=30)clearInterval(poll);if(!document.hidden)check()},20000);
 check();
 $("leave").onclick=async()=>{
   try{
     const {error}=await client.auth.signOut({scope:"local"});
     if(error)throw error;
     signIn();
   }catch{$("exportNote").textContent="Sign out failed. Retry. / पुन्हा प्रयत्न करा."}
 };
 $("exportOffice").onclick=async()=>{
   const note=$("exportNote");
   if(navigator.userAgent.includes("AdvProDocumentNative/1")){
     note.textContent="For a JSON backup, sign in at advpro.in in your browser. / JSON बॅकअपसाठी ब्राउझरमध्ये advpro.in वर साइन इन करा.";
     return;
   }
   if(!uid||ended||$("exportOffice").disabled)return;
   $("exportOffice").disabled=true;
   try{
     const {data,error}=await client.rpc("aop_expired_office_backup");
     if(error)throw error;
     if(ended||(await client.auth.getSession()).data?.session?.user?.id!==uid)return;
     if(!data){note.textContent="No saved office data. / जतन केलेली माहिती नाही.";return}
     const a=document.createElement("a");
     const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
     a.href=url;a.download="advocate-billing-backup.json";document.body.append(a);a.click();a.remove();
     setTimeout(()=>URL.revokeObjectURL(url),60000);
     note.textContent="Keep the JSON file private. / बॅकअप सुरक्षित ठेवा.";
   }catch{note.textContent="Backup unavailable. Retry. / बॅकअपसाठी पुन्हा प्रयत्न करा."}
   finally{$("exportOffice").disabled=false}
 };
})();