// Run before parsing the form. The locked office verifies the account before loading any records.
(()=>{
 if(!navigator.userAgent.includes("AdvProDocumentNative/1"))return;
 document.documentElement.classList.add("android-auth");
 if(location.search||location.hash)return;
 try{
  if(!localStorage.getItem("aop-public-classic-v1"))return;
  const root=document.documentElement;
  root.classList.add("app-resuming");
  const release=()=>root.classList.remove("app-resuming");
  const fallback=setTimeout(()=>{
   if(window.officeResumePending)location.replace('/login.html?mode=reauth');
   else release();
  },15000);
  window.endOfficeResume=()=>{clearTimeout(fallback);release()};
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
  location.replace('/office.html?resume=1');
  window.officeResumePending=true;
 }catch{}
})();
