// Run before parsing the form. Storage can only select the waiting screen.
(()=>{
 if(!navigator.userAgent.includes("AdvProDocumentNative/1")||location.search||location.hash)return;
 try{
  if(!localStorage.getItem("aop-public-classic-v1"))return;
  const root=document.documentElement;
  root.classList.add("app-resuming");
  const release=()=>root.classList.remove("app-resuming");
  const fallback=setTimeout(release,15000);
  window.endOfficeResume=()=>{clearTimeout(fallback);release()};
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
 }catch{}
})();
