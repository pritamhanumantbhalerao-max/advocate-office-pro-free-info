"use strict";
(()=>{
 const localize=text=>window.AOPL10n?.text(String(text??""))||String(text??"");
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
 let current=null,waiting=[],dialog,heading,message,input,cancel,ok,toastHost,toastTimer,previousFocus;
 function build(){
  if(dialog)return;
  dialog=make("dialog","aop-app-dialog");dialog.id="aopAppDialog";dialog.setAttribute("aria-labelledby","aopAppDialogTitle");dialog.setAttribute("aria-describedby","aopAppDialogMessage");dialog.setAttribute("aria-modal","true");
  const card=make("div","aop-app-dialog-card"),brand=make("div","aop-app-dialog-brand","Advocate Office PRO");heading=make("h2","aop-app-dialog-title");heading.id="aopAppDialogTitle";message=make("p","aop-app-dialog-message");message.id="aopAppDialogMessage";
  input=make("input","aop-app-dialog-input");input.type="text";input.autocomplete="off";input.setAttribute("aria-label","Value");input.hidden=true;
  const actions=make("div","aop-app-dialog-actions");cancel=make("button","aop-app-dialog-cancel","Cancel");ok=make("button","aop-app-dialog-ok","OK");cancel.type=ok.type="button";actions.append(cancel,ok);card.append(brand,heading,message,input,actions);dialog.append(card);document.body.append(dialog);
  cancel.addEventListener("click",()=>finish(false));ok.addEventListener("click",()=>finish(true));
  dialog.addEventListener("cancel",e=>{e.preventDefault();finish(false)});
  dialog.addEventListener("close",()=>{if(current&&!dialog.open)finish(false)});
  dialog.addEventListener("keydown",e=>{
   if(!current)return;if(e.key==="Escape"){e.preventDefault();e.stopPropagation();finish(false)}
   if(e.key==="Enter"&&e.target===input){e.preventDefault();finish(true)}
   if(e.key==="Tab"&&typeof dialog.showModal!=="function"){const list=[input,cancel,ok].filter(x=>!x.hidden&&!x.disabled),first=list[0],last=list.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
  });
 }
 function pump(){
  if(current||!waiting.length)return;build();current=waiting.shift();previousFocus=document.activeElement;
  const isPrompt=current.kind==="prompt";const isAlert=current.kind==="alert";dialog.setAttribute("role",isPrompt?"dialog":"alertdialog");
  heading.textContent=localize(isPrompt?"Enter value":isAlert?"Notice":"Confirm action");message.textContent=localize(current.message);input.hidden=!isPrompt;input.value=isPrompt?String(current.value??""):"";input.inputMode=current.inputMode||"text";cancel.hidden=isAlert;cancel.textContent=localize("Cancel");ok.textContent=localize("OK");
  try{if(typeof dialog.showModal==="function")dialog.showModal();else{dialog.setAttribute("open","");dialog.classList.add("aop-dialog-fallback");}}catch{dialog.setAttribute("open","");dialog.classList.add("aop-dialog-fallback");}
  (isPrompt?input:isAlert?ok:cancel).focus({preventScroll:true});if(isPrompt)input.select();
 }
 function finish(yes){
  const item=current;if(!item)return;current=null;const val=item.kind==="prompt"?(yes?input.value:null):item.kind==="confirm"?!!yes:undefined;
  if(dialog.open){try{if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open")}catch{dialog.removeAttribute("open")}}dialog.classList.remove("aop-dialog-fallback");input.value="";
  if(previousFocus?.isConnected){try{previousFocus.focus({preventScroll:true})}catch{}}previousFocus=null;item.resolve(val);queueMicrotask(pump);
 }
 function open(kind,message,value,inputMode){return new Promise(resolve=>{waiting.push({kind,message,value,inputMode,resolve});pump()})}
 function toast(text){
  if(!toastHost){toastHost=make("div","aop-app-toast");toastHost.id="aopAppToast";toastHost.setAttribute("role","status");toastHost.setAttribute("aria-live","polite");toastHost.hidden=true;document.body.append(toastHost)}
  toastHost.textContent=localize(text);toastHost.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toastHost.hidden=true},3200);
 }
 window.AOPDialog=Object.freeze({alert:message=>open("alert",message),confirm:message=>open("confirm",message),prompt:(message,value="",inputMode="text")=>open("prompt",message,value,inputMode),toast,dismissTop:()=>{if(!current)return false;finish(false);return true},isOpen:()=>!!current});
})();