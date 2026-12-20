(()=>{"use strict";
const $=id=>document.getElementById(id),login=$("loginMode")||$("signin"),signup=$("registerMode")||$("signup"),form=$("authForm")||$("emailForm"),heading=$("formTitle")||$("heading");
if(!login||!signup||!form||!heading)return;
let previous="",running;
const reduce=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
function refresh(){
 const mode=signup.getAttribute("aria-pressed")==="true"?"signup":login.getAttribute("aria-pressed")==="true"?"signin":"other";
 document.body.dataset.authMode=mode;
 const key=mode+"|"+heading.textContent+"|"+form.hidden;
 if(previous&&previous!==key&&!form.hidden&&!reduce()&&typeof form.animate==="function"){
  running?.cancel();running=form.animate([{opacity:0.6,transform:"translateY(6px)"},{opacity:1,transform:"translateY(0)"}],{duration:240,easing:"cubic-bezier(.2,.7,.3,1)"});
 }
 previous=key;
}
const observer=new MutationObserver(refresh);
observer.observe(login,{attributes:true,attributeFilter:["aria-pressed"]});observer.observe(signup,{attributes:true,attributeFilter:["aria-pressed"]});observer.observe(heading,{childList:true,characterData:true,subtree:true});observer.observe(form,{attributes:true,attributeFilter:["hidden"]});
for(const button of [login,signup])button.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;const next=e.key==="Home"?login:e.key==="End"?signup:button===login?signup:login;if(!next.disabled){e.preventDefault();next.focus();next.click();}});
const toggle=$("emailPasswordToggle"),password=$("password");
if(toggle&&password)toggle.addEventListener("click",()=>{const show=password.type==="password";password.type=show?"text":"password";toggle.textContent=show?"Hide":"Show";toggle.setAttribute("aria-pressed",String(show));toggle.setAttribute("aria-label",show?"Hide password":"Show password");});
refresh();
})();
