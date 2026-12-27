"use strict";
(()=>{
 const encoder=new TextEncoder();
 async function derive(password,salt){
  const raw=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,hash:"SHA-256",iterations:600000},raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])
 }
 const storageKey="aop-private-brief-v1";
 async function sessionSealer(password){
  if(password.trim().length<14)throw Error();
  const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(password,salt);
  return async text=>{
  if(text.length>10000)throw Error();
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,encoder.encode(text));
  return JSON.stringify([[...salt],[...iv],[...new Uint8Array(bytes)]])
 }
 }
 async function seal(text,password){return (await sessionSealer(password))(text)}
 async function read(raw,password){
  if(!raw||raw.length>200000)throw Error();
  const [salt,iv,data]=JSON.parse(raw).map(a=>Uint8Array.from(a));
  if(salt.length!==16||iv.length!==12)throw Error();
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},await derive(password,salt),data))
 }
 window.AOPBriefVault={seal,read,storageKey,sessionSealer};
 const out=document.getElementById("briefContent");
 if(!out)return;
 const pass=document.getElementById("briefPass");
 let timer,request=0;
 function lock(){request++;clearTimeout(timer);pass.value="";out.textContent=""}
 document.getElementById("lockBrief").onclick=lock;
 document.getElementById("eraseBrief").onclick=()=>{lock();localStorage.removeItem(storageKey);out.textContent="Removed from this device."};
 document.getElementById("openBrief").onclick=async()=>{
  const password=pass.value;lock();const current=request;
  try{const text=await read(localStorage.getItem(storageKey),password);if(current===request){out.textContent=text;timer=setTimeout(lock,120000)}}
  catch{if(current===request)out.textContent="No saved copy or incorrect passphrase."}
 };
 window.addEventListener("pagehide",lock);document.addEventListener("visibilitychange",()=>{if(document.hidden)lock()})
})();
