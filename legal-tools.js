"use strict";
(()=>{
const modules=[
 {id:"limitation",name:"Limitation Tracker",mr:"अंतिम तारखा",desc:"Record and track verified filing deadlines.",mark:"01"},
 {id:"preparation",name:"Case Preparation",mr:"केसची तयारी",desc:"Case-wise checklists and progress.",mark:"02"},
 {id:"draft",name:"Drafting Studio",mr:"कायदेशीर मसुदे",desc:"Editable drafting outlines and saved drafts.",mark:"03"},
 {id:"evidence",name:"Evidence Register",mr:"पुरावे व दस्तऐवज",desc:"Exhibit, document and original-copy records.",mark:"05"},
 {id:"planner",name:"Daily Planner",mr:"दैनंदिन कामे",desc:"Track daily work and completion.",mark:"06"},
 {id:"calculator",name:"Legal Calculators",mr:"गणना",desc:"Interest, area, fee estimates and date arithmetic.",mark:"07"},
 {id:"appointment",name:"Appointments",mr:"पक्षकार भेटी",desc:"Schedule and track private client meetings.",mark:"08"},
 {id:"notice",name:"Notice Tracker",mr:"नोटीस नोंदी",desc:"Track dispatch, delivery and replies.",mark:"09"},
 {id:"diary",name:"Legal Diary",mr:"खाजगी नोंदी",desc:"Case-related diary and private notes.",mark:"10"},
];
const f=(key,label,type="text",required=false,extra={})=>({key,label,type,required,...extra});
const ref=f("caseRef","Party name / Case reference","case");
const note=f("notes","Notes / नोंदी","textarea",false,{max:4000});
const title=f("title","Title / विषय","text",true);
const status=(values)=>f("status","Status","select",true,{options:values});
const configs={
 limitation:{label:"Deadline",intro:"Enter the deadline after verifying the applicable law, court rules, exclusions and extensions. Countdown is calendar-day arithmetic only, not a legal limitation opinion.",fields:[title,ref,f("date","Verified filing deadline","date",true),f("source","Rule / order / verification reference"),status(["Pending","Filed","Closed"]),note],sort:"date",complete:"Filed"},
 evidence:{label:"Document",intro:"Metadata and location/reference only. Actual files are not uploaded to the cloud by this register.",fields:[title,ref,f("exhibit","Exhibit number"),f("location","Original / copy location or file reference"),f("date","Received / filing date","date"),status(["Pending","Received","Filed","Returned"]),note],sort:"date",complete:"Filed"},
 planner:{label:"Task",intro:"Private task list; these are saved tasks, not automatic device notifications.",fields:[title,ref,f("date","Date","date",true),f("time","Time","time"),f("priority","Priority","select",true,{options:["Normal","High","Urgent"]}),status(["Pending","In progress","Completed"]),note],sort:"date",complete:"Completed"},
 appointment:{label:"Appointment",intro:"Private appointment register. No calendar invitations or messages are sent automatically.",fields:[f("title","Client / appointment name","text",true),ref,f("date","Meeting date","date",true),f("time","Meeting time","time"),f("location","Location / meeting mode"),status(["Scheduled","Completed","Cancelled"]),note],sort:"date",complete:"Completed"},
 notice:{label:"Notice",intro:"Save a notice, then open Receipts to attach private PDF or image proof. Saving a record does not send or deliver a legal notice.",fields:[title,ref,f("recipient","Recipient / पक्षकार"),f("date","Dispatch date","date"),f("mode","Method / tracking number"),f("delivery","Delivery / acknowledgment date","date"),f("reply","Reply deadline (verified by you)","date"),status(["Draft","Sent","Delivered","Replied","Closed"]),note],sort:"date",complete:"Closed"},
 diary:{label:"Diary entry",intro:"Private notes linked to your case. These entries stay in the signed-in office.",fields:[title,ref,f("date","Entry date","date",true),f("notes","Diary note","textarea",true,{max:6000})],sort:"date",newest:true},
 draft:{label:"Draft",intro:"Create editable drafting outlines. They are not court-ready documents; review governing law, facts, jurisdiction and prescribed formats.",fields:[title,ref,f("kind","Draft type","select",true,{options:["Legal notice","Affidavit","Pursis","Vakalatnama","Application","Civil pleading","Other"]}),f("body","Draft text","textarea",true,{max:14000})],newest:true}
};
const templates={
 "Legal notice":"LEGAL NOTICE\n\n[Sender / advocate]\n[Recipient]\n[Subject and reference]\n\n1. Material facts and chronology\n2. Legal grounds (verify applicable provisions)\n3. Precise demand and verified response period\n4. Contact and service details\n\n[Date, place and signature]",
 "Affidavit":"AFFIDAVIT\n\n[Honourable court / authority and case reference]\n[Deponent details]\n\n1. Personal knowledge and facts\n2. Documents relied upon\n3. Statements to be verified\n\n[Verification, date, place, signature and attestation as applicable]",
 "Pursis":"PURSIS\n\n[Honourable court]\n[Case number / parties]\n\n[Specific facts and statement intended to be placed on record]\n[Prayer / record requested]\n\n[Date, place, party / advocate signature]",
 "Vakalatnama":"VAKALATNAMA — DRAFTING CHECKLIST\n\n[Court and case number]\n[Party / appointing person]\n[Advocate / authorised details]\n[Authority and scope as applicable]\n[Prescribed court form, required signatures, stamps and acceptance]\n\nUse the applicable prescribed form; verify local court requirements.",
 "Application":"APPLICATION\n\n[Court / authority, case number, parties]\n[Provision and subject (verify)]\n\n1. Facts\n2. Grounds\n3. Relief sought\n4. Supporting documents\n\n[Date, place and signature]",
 "Civil pleading":"CIVIL PLEADING — OUTLINE\n\n[Court, parties and addresses]\n[Jurisdiction and valuation (verify)]\n[Material facts / cause of action]\n[Legal grounds]\n[Reliefs / prayers]\n[List of documents]\n[Verification and signatures as applicable]",
 "Other":"[Document title]\n\n[Court, authority or recipient]\n[Case / reference]\n\n[Material facts]\n[Grounds]\n[Relief / request]\n[Date, place and signature]"
};
let ctx,active="",busy=false,search="",selectedPrep="",editor=null;
const linked={...ref,required:true};
const hearing=f("date","Date / दिनांक","date",true);
const memo=(key,label,required=false)=>f(key,label,"textarea",required,{max:4000});
const registers={
 witness:["Witness","साक्षीदार",[title,linked,f("number","Witness no. (PW / DW)"),f("contact","Contact & address"),f("summons","Summons reference"),f("date","Evidence date","date"),status(["Proposed","Summoned","Examined","Discharged"]),note]],
 cross:["Cross examination","उलटतपासणी",[title,linked,hearing,f("witness","Witness name / number","text",true),memo("questions","Questions / प्रश्न",true),memo("answers","Answers"),memo("contradictions","Contradictions & exhibit references"),note]],
 roz:["Roznama","रोजनामा",[title,linked,hearing,memo("proceedings","Proceedings / कामकाज",true),memo("order","Order / आदेश"),f("next","Next date (record only)","date"),note]],
 copies:["Certified copy","प्रमाणित प्रत",[title,linked,f("application","Application no.","text",true),hearing,f("ready","Ready date","date"),f("collected","Collection date","date"),status(["Applied","Ready","Collected"]),note]],
 property:["Title search","मालकी हक्क शोध",[title,ref,f("gat","Survey / Gat no.","text",true),f("place","Village, Taluka, District"),f("period","Search period"),memo("chain","Ownership history with deed references",true),memo("charges","Encumbrances and missing records"),memo("opinion","Advocate’s opinion for review"),note]]
};
for(const [id,[label,mr,fields]] of Object.entries(registers)){
 modules.push({id,name:label,mr,desc:mr});
 configs[id]={label,fields,sort:"date",newest:true,intro:mr+" · "+({roz:"Office notes only. Update the calendar separately in Case Details.",property:"Record your document checks. No registry lookup or automated title certification.",cross:"Private preparation notes. Never included in client drafts."}[id]||"Private office register.")};
}
modules.push({id:"casefile",name:"Case file / केस फाईल"},{id:"conflicts",name:"Conflict check / हितसंबंध तपासणी"});
let fileRef="",section="";
function conflictView(host){
 host.append(heading("Conflict check / हितसंबंध तपासणी","Search current office records only. Review possible matches manually, including spelling variations. An empty result does not establish clearance."));
 const q=E("input"),results=E("div","legal-record-list"),bar=E("div","legal-toolbar");
 q.type="search";q.placeholder="Client or opposite party";q.setAttribute("aria-label",q.placeholder);
 bar.append(q);host.append(bar,results);
 q.oninput=()=>{
  results.replaceChildren();const api=window.AOPCaseSearch,term=api.normalize(q.value);
  if(!term)return;
  const match=(name,source)=>{if(api.normalize(name).includes(term))results.append(E("div","legal-record",name+" · "+source))};
  for(const c of ctx.getData().clients)match(c.name,"Client");
  for(const c of cases())for(const side of ["p","r"])for(const name of api.partyNames(c,side))
   match(name,(side==="p"?"Petitioner":"Respondent")+" · "+c.cino+" · "+(c.representedRole||"Side unrecorded"));
  if(!results.childElementCount)appendEmpty(results,"No matching name in saved records.");
 };
}
const fileKeys=["evidence","witness","cross","roz","copies","draft","property","diary","notice"];
function briefText(c){
 return ["Saved "+new Date().toLocaleString("en-IN"),c.cino,partyDisplay(c),c.establishment_name,c.purpose_name,"Next saved date: "+(c.date_next_list||"—"),"Disposal: "+(c.date_of_decision||"—")].join("\n")
}
let stopBriefRefresh=()=>{};
function refreshWhenOnline(panel,user,cnr,seal,previous,msg){
 stopBriefRefresh();
 let running=false,closed=false;
 const vault=window.AOPBriefVault;
 const visible=()=>panel.isConnected&&panel.open&&!document.hidden&&!panel.closest(".hidden,[hidden]");
 const active=()=>!closed&&visible()&&!document.body.classList.contains("locked")&&window.cloud?.userId===user&&window.cloud.permission==="owner"&&localStorage.getItem(vault.storageKey)===previous;
 function stop(){
  observer.disconnect();closed=true;window.removeEventListener("online",refresh);window.removeEventListener("pagehide",stop);
  document.removeEventListener("visibilitychange",hide);panel.removeEventListener("toggle",hide);
  if(stopBriefRefresh===stop)stopBriefRefresh=()=>{};
  msg.textContent="Auto-refresh stopped. Your last saved offline copy remains until removed."
 }
 function hide(){if(!visible()||document.body.classList.contains("locked"))stop()}
 const observer=new MutationObserver(hide);
 for(const node of [document.body,panel.closest(".page")])if(node)observer.observe(node,{attributes:true,attributeFilter:["class","hidden"]});
 async function refresh(){
  if(running)return;
  running=true;
  try{
   if(!active()){stop();return}
   const {data,error}=await window.officeSupabase.from("practice_state").select("data,revision").eq("user_id",user).single();
   if(error||!data||data.revision<window.cloud.revision)throw Error();
   const matches=(data.data.ecourtCases||[]).filter(x=>String(x.cino).toUpperCase()===cnr);
   if(matches.length!==1){stop();msg.textContent="Case unavailable. Review or remove your saved copy.";return}
   const next=await seal(briefText(matches[0]));
   if(!active()){stop();return}
   localStorage.setItem(vault.storageKey,next);previous=next;
   msg.textContent="Offline copy refreshed from the cloud. / ऑफलाइन प्रत अद्ययावत झाली."
  }catch{if(!closed)msg.textContent="Refresh failed. Last saved copy retained."}
  finally{running=false}
 }
 window.addEventListener("online",refresh);window.addEventListener("pagehide",stop);
 document.addEventListener("visibilitychange",hide);panel.addEventListener("toggle",hide);stopBriefRefresh=stop
}
function offlinePanel(host,c){
 const panel=E("details","legal-record"),pass=E("input"),label=E("label","legal-field","Separate offline passphrase (14+ characters)"),msg=E("p","legal-muted"),link=E("a","btn light","Open offline copy");
 link.href="/case-offline.html";pass.type="password";pass.autocomplete="new-password";label.append(pass);
 const option=E("label","legal-field","Refresh this copy on reconnect while this panel stays open and visible / कनेक्शन आल्यावर प्रत अद्ययावत करा"),auto=E("input");
 auto.type="checkbox";option.append(auto);auto.onchange=()=>{if(!auto.checked)stopBriefRefresh()};
 const btn=B("Save encrypted snapshot",async()=>{
  const vault=window.AOPBriefVault,user=window.cloud.userId,text=briefText(c);
  if(pass.value.trim().length<14){msg.textContent="Choose a longer passphrase.";return}
  btn.disabled=true;
  try{
   if(!vault||!navigator.serviceWorker?.controller||!window.caches)throw Error();
   if(!await window.AOPDialog.confirm("Replace the device’s one offline copy with these details? This copy remains after logout.\n"+text))return;
   const seal=await vault.sessionSealer(pass.value),encrypted=await seal(text);
   const cache=await caches.open("aop-brief-shell-v1");
   await cache.addAll(["/case-offline.html","/brief-vault.js"]);
   if(!panel.isConnected||!panel.open||document.hidden||panel.closest(".hidden,[hidden]")||window.cloud?.userId!==user||window.cloud.permission!=="owner")return;
   stopBriefRefresh();localStorage.setItem(vault.storageKey,encrypted);
   if(auto.checked)refreshWhenOnline(panel,user,String(c.cino).toUpperCase(),seal,encrypted,msg);
   msg.textContent="Local copy saved. Bookmark the offline page and verify offline access before relying on it."
  }catch{msg.textContent="Offline storage unavailable. Refresh online or use a supported browser."}
  finally{pass.value="";btn.disabled=false}
 });
 panel.append(E("summary","","Offline access / ऑफलाइन प्रत"),E("p","legal-muted","Personal devices only. One encrypted, read-only copy per browser, shared across logins. No password recovery. Optional refresh stops when you leave or hide this panel. Save again to restart."),label,option,btn,link,msg);host.append(panel)
}
function caseFinance(host){
 host.append(heading("Case profit & loss / जमा खर्च","Edit these totals for this case only. Wallet and invoices stay unchanged. / हे बदल फक्त या केसपुरते आहेत."));
 const summary=E("div","legal-record"),list=E("div","legal-record-list"),selected=[];
 const ref=fileRef.toUpperCase(),data=ctx.getData(),links=rows("financeLinks");
 const saved=new Map(),counts=new Map();
 for(const row of links){
  if(!Array.isArray(row.items)||row.items.some(k=>typeof k!=="string"||saved.has(k)))throw Error("Check saved case links before editing.");
  for(const key of row.items)saved.set(key,row.id)
 }
 const idOf=(x,kind)=>{const value=kind==="invoice"?x.id:x.p3ExpenseId;return value==null||value===""?"":kind+":"+value};
 for(const [kind,items] of [["invoice",data.invoices],["expense",data.officeExpenses]])for(const x of items){
  const key=idOf(x,kind);if(key)counts.set(key,(counts.get(key)||0)+1)
 }
 const feedback=E("p","legal-muted");feedback.setAttribute("role","status");
 const save=B("Save case links / निवड जतन करा",async()=>{
  if(busy||save.disabled||editor)return;
  const picked=selected.filter(r=>r.box.checked&&!r.box.disabled);
  if(!await window.AOPDialog.confirm("Save "+picked.length+" links for "+ref+"? This replaces the prior selection, including any missing items. Amounts and payments stay unchanged."))return;
  if(busy||!save.isConnected||fileRef.toUpperCase()!==ref||window.cloud?.permission!=="owner"||!ctx.canSave()||!ctx.canWrite||ctx.getData()!==data||root().financeLinks!==initial||picked.some(r=>!(r.kind==="invoice"?data.invoices:data.officeExpenses).includes(r.x)||idOf(r.x,r.kind)!==r.key)){
   feedback.textContent="Office data changed or access unavailable. Reopen this case.";return
  }
  save.disabled=true;
  try{
   const fresh=new Map();
   const items=picked.map(r=>{
    if(r.key)return r.key;
    const id=crypto.randomUUID();fresh.set(r.x,id);return "expense:"+id
   });
   const next=links.filter(row=>row.id!==ref);
   if(items.length)next.push({id:ref,items});
   if(next.length>250){feedback.textContent="Case link limit reached.";return}
   const ok=await update("financeLinks",()=>{
    for(const [x,id] of fresh)x.p3ExpenseId=id;
    return next
   });
   if(ok){renderView();message("Case links saved. / निवड जतन केली.");return}
   feedback.textContent="Save failed. Check cloud status and export a backup before reloading."
  }catch{feedback.textContent="Could not save links. Reopen this case."}
  finally{save.disabled=false}
 },"gold");
 const initial=root().financeLinks,linked=E("div","legal-record-list");
 const fields=[["received","Received","जमा"],["due","Outstanding","बाकी"],["cost","Direct expenses","थेट खर्च"],["net","Net income","निव्वळ उत्पन्न"]];
 const records=rows("caseFiguresV1"),manual=records.find(x=>x.id===ref)||{};
 if(records.filter(x=>x.id===ref).length>1||fields.some(([key])=>manual[key]!==undefined&&(!Number.isSafeInteger(manual[key])||(key!=="net"&&manual[key]<0))))throw Error("Check saved case figures.");
 const amount=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n/100);
 const owner=()=>window.cloud?.permission==="owner"&&ctx.canWrite&&ctx.canSave();
 const changed=()=>selected.some(r=>r.box.checked!==(saved.get(r.key)===ref&&!r.box.disabled));
 const fingerprint=()=>JSON.stringify([root().caseFiguresV1,root().financeLinks,(data.dailyReceipts||[]).filter(x=>x.courtBoardRef===ref).map(x=>x.amount),data.invoices.map(x=>[x.id,x.received,x.due]),data.officeExpenses.map(x=>[x.p3ExpenseId,x.amount])]);
 const snapshot=fingerprint();
 const current=()=>owner()&&ctx.getData()===data&&fileRef.toUpperCase()===ref&&cases().filter(x=>String(x.cino).toUpperCase()===ref).length===1&&snapshot===fingerprint()&&!changed();
 const manage=E("details","legal-record case-link-manager"),caption=E("summary","","Manage invoice & expense links / जोडलेल्या नोंदी");
 manage.append(caption,E("p","legal-muted","Linked Wallet and Court Board receipts count in automatic totals. Edit them in Wallet. Linking affects automatic totals. Editing a linked record changes the original invoice or expense."),save,linked,list);
 host.append(summary,feedback,manage);
 function figures(values){
  const base={received:0,due:0,cost:0};
  for(const receipt of data.dailyReceipts||[])if(receipt.courtBoardRef===ref)base.received+=Math.round(Number(receipt.amount||0)*100);
  for(const r of selected)if(r.box.checked){base.received+=r.paid;base.due+=r.due;base.cost+=r.cost}
  const totals={received:values.received??base.received,due:values.due??base.due,cost:values.cost??base.cost};
  base.net=totals.received-totals.cost;totals.net=base.net+(values.net??0);
  return {base,totals}
 }
 function refresh(){
  const {base,totals}=figures(manual);
  summary.replaceChildren();
  for(const [key,label,mr] of fields){
   const row=E("div","case-figure"),info=E("div");
   info.append(E("span","",label+" / "+mr),E("strong","",amount(totals[key])));
   if(manual[key]!==undefined)info.append(E("small","legal-muted",key==="net"?"Adjustment / समायोजन "+amount(manual.net):"Manual / स्वतः भरलेली · Linked "+amount(base[key])));
   row.append(info);
   if(owner()){
    const edit=B("Edit / बदला",()=>openAmount(key,label,totals[key],base[key]));
    edit.setAttribute("aria-label","Edit "+label+" / "+mr+" बदला");
    edit.dataset.figure=key;edit.disabled=changed();row.append(edit)
   }
   summary.append(row)
  }
  summary.append(E("small","legal-muted",changed()?"Save links or undo selection changes before editing.":"Net income = Received − Direct expenses"+(manual.net?" + Adjustment":"")));
 }
 function openAmount(key,label,total,base){
  if(editor){editor.scrollIntoView({block:"nearest"});return}
  if(busy||!current()){feedback.textContent="Reopen the case to see current figures.";return}
  const form=E("form","legal-record case-amount-editor"),field=E("label","legal-field",label+" (₹)"),value=E("input"),note=E("p","legal-muted"),actions=E("div","legal-actions");
  value.type="number";value.name="caseAmount";value.step="0.01";value.required=true;value.value=(total/100).toFixed(2);
  if(key!=="net")value.min="0";
  field.append(value);note.setAttribute("role","status");editor=form;
  form.append(field,E("small","legal-muted",key==="net"?"A negative value means a loss. The difference is saved as a case adjustment.":"Manual total replaces the linked figure until you restore automatic calculation."),note,actions);
  const submit=E("button","btn gold","Save / जतन करा");submit.type="submit";actions.append(submit);
  if(manual[key]!==undefined)actions.append(B("Use automatic / आपोआप मोजा",()=>apply(true)));
  actions.append(B("Cancel / रद्द करा",()=>{if(!busy){editor=null;form.remove()}}));
  summary.prepend(form);form.scrollIntoView({block:"nearest"});value.focus();value.select?.();
  form.onsubmit=e=>{e.preventDefault();return apply(false)};
  async function apply(reset){
   if(busy||editor!==form||submit.disabled)return;
   const raw=value.value.trim(),n=reset?base:Math.round(Number(raw)*100);
   if((!reset&&!/^-?\d{1,10}(?:\.\d{1,2})?$/.test(raw))||!Number.isSafeInteger(n)||(key!=="net"&&n<0)){
    note.textContent="Enter a valid rupee amount with up to two decimals. / योग्य रक्कम भरा.";return
   }
   if(!reset&&n===total){note.textContent="No changes. / बदल नाही.";return}
   const next={...manual,id:ref};
   if(reset||(key==="net"&&n===base))delete next[key];else next[key]=key==="net"?n-base:n;
   const projected=figures(next).totals;
   if(!Object.values(projected).every(Number.isSafeInteger)){note.textContent="Check the linked amounts.";return}
   submit.disabled=true;
   try{
    const detail=ref+"\n"+label+" · "+amount(total)+" → "+amount(n)+"\nNet income · "+amount(projected.net)+(key==="net"?"\nAdjustment · "+amount(next.net||0):"")+"\nSave only for this case? / फक्त या केससाठी जतन करायचे?";
    if(!await window.AOPDialog.confirm(detail))return;
    if(busy||editor!==form||!form.isConnected||!current()){note.textContent="Office data or access changed. Reopen the case.";return}
    const before=data.legalWorkspaceV1;
    const remaining=records.filter(r=>r.id!==ref);
    if(fields.some(([k])=>next[k]!==undefined))remaining.push({...next,updatedAt:new Date().toISOString()});
    busy=true;
    try{
     data.legalWorkspaceV1={...before,caseFiguresV1:remaining};
     if(!await ctx.persist())throw Error("Save failed");
    }catch{
     if(data.legalWorkspaceV1?.caseFiguresV1===remaining){
      if(before===undefined)delete data.legalWorkspaceV1;else data.legalWorkspaceV1=before
     }
     note.textContent="Save failed. Check sync before retrying. / जतन झाले नाही.";return
    }finally{busy=false}
    if(editor===form&&form.isConnected&&fileRef.toUpperCase()===ref){renderView();message("Case figures saved. / केसचा हिशोब जतन केला.")}
   }finally{submit.disabled=false}
  }
 }
 function openEdit(row,x,kind,box,original){
  if(editor){editor.scrollIntoView({block:"nearest"});return}
  if(busy||!ctx.canWrite||!ctx.canSave()||window.cloud?.permission!=="owner")return;
  if(selected.some(r=>r.box.checked!==(saved.get(r.key)===ref&&!r.box.disabled))){
   feedback.textContent="Save case links or undo selection changes first. / आधी निवड जतन करा.";feedback.scrollIntoView({block:"nearest"});return
  }
  if(!box.checked||JSON.stringify(x)!==original){feedback.textContent="Reopen the case to see current figures.";return}
  const invoice=kind==="invoice",form=E("form","legal-record"),note=E("p","legal-muted");
  editor=form;note.setAttribute("role","status");
  form.append(E("strong","",invoice?"Edit received fee / जमा फी बदला":"Edit expense / खर्च बदला"));
  function input(name,title,type,value){
   const el=E("input"),label=E("label","legal-field",title);
   el.type=type;el.name=name;el.required=true;el.value=String(value??"");label.append(el);form.append(label);return el
  }
  const value=input("figure",invoice?"Total received so far (₹) / आजपर्यंत जमा":"Amount (₹) / रक्कम","number",invoice?x.received||0:x.amount);
  value.min=invoice?"0":"0.01";value.step="0.01";
  let date,desc;
  if(invoice){
   value.max=String(cents(x.total)/100);
   form.append(E("p","legal-muted","Invoice total · "+amount(cents(x.total))+" · Enter the total received to date."))
  }else{
   date=input("day","Date / तारीख","date",x.date);
   desc=input("detail","Description / तपशील","text",x.description)
  }
  const submit=E("button","btn gold","Save changes / बदल जतन करा");submit.type="submit";
  const cancel=B("Cancel / रद्द करा",()=>{if(!busy){editor=null;form.remove()}});
  const actions=E("div","legal-actions");actions.append(submit,cancel);form.append(note,actions);row.append(form);
  value.focus();
  form.onsubmit=async e=>{
   e.preventDefault();
   if(busy||editor!==form||submit.disabled)return;
   const raw=value.value.trim(),n=Number(raw),paise=cents(n);
   if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isSafeInteger(paise)||(invoice?paise>cents(x.total):paise<=0)){
    note.textContent="Check amount and invoice limit. / रक्कम तपासा.";return
   }
   if(!invoice&&(!validDay(date.value)||!desc.value.trim())){note.textContent="Enter a valid date and description.";return}
   const old=cents(invoice?x.received:x.amount),patch=invoice?{received:n}:{amount:n,date:date.value,description:desc.value.trim()};
   if(old===paise&&(invoice||(x.date===patch.date&&x.description===patch.description))){note.textContent="No changes. / बदल नाही.";return}
   const detail=invoice?"Invoice "+x.number+" · Received "+amount(old)+" → "+amount(paise)+" · Due "+amount(cents(x.total)-paise)+(paise>old?"\nReceipt delivery follows your existing settings and consent.":""):
    "Office Wallet · "+x.date+" "+x.description+" "+amount(old)+" → "+patch.date+" "+patch.description+" "+amount(paise);
   submit.disabled=true;
   try{
    if(!await window.AOPDialog.confirm(ref+"\n"+detail+"\nUpdate the original record? / मूळ नोंद बदलायची आहे का?"))return;
    if(busy||editor!==form||!form.isConnected||ctx.getData()!==data||fileRef.toUpperCase()!==ref||!ctx.canSave()||window.cloud?.permission!=="owner")return;
    busy=true;note.textContent="Saving…";
    try{
     if(!await ctx.saveCaseFinance(ref,kind,x,original,patch)){note.textContent="Cloud save failed. Export Backup before reloading.";return}
     renderView();message("Case figures updated. / जमा खर्च सुधारला.")
    }finally{busy=false}
   }catch(err){note.textContent=err.message||"Verify the record before retrying."}
   finally{submit.disabled=false}
  }
 }
 function add(x,kind,label,paid,due,cost){
  const box=E("input"),row=E("div","legal-record"),line=E("label");box.type="checkbox";
  box.onchange=()=>{if(editor||busy){box.checked=!box.checked;return}refresh()};
  const key=idOf(x,kind),owner=saved.get(key);
  const invalid=key?counts.get(key)!==1:kind==="invoice";
  box.disabled=invalid||!!(owner&&owner!==ref);
  box.checked=!box.disabled&&owner===ref;
  if(box.disabled)label+=invalid?" · Missing or duplicate ID":" · Linked to "+owner;
  selected.push({x,kind,key,box,paid,due,cost});line.append(box,E("span","",label));row.append(line);(box.checked?linked:list).append(row);
  if(box.checked&&ctx.canWrite&&ctx.canSave()&&ctx.saveCaseFinance){
   if(x.staffPayment){row.append(E("p","legal-muted","Edit staff payments in Payroll."));return}
   if(kind==="invoice"&&(x.total==null||!Number.isFinite(Number(x.total)))){row.append(E("p","legal-muted","Check the total in Invoices."));return}
   const original=JSON.stringify(x),buttons=E("div","legal-actions");
   buttons.append(B(kind==="invoice"?"Edit fee / फी बदला":"Edit expense / खर्च बदला",()=>openEdit(row,x,kind,box,original)));row.append(buttons)
  }
 }
 const cents=n=>Math.round(Number(n||0)*100);
 for(const x of data.invoices)add(x,"invoice",[x.number,x.client,x.caseNo,x.court,x.date,amount(cents(x.received))].filter(Boolean).join(" · "),cents(x.received),cents(x.due),0);
 for(const x of data.officeExpenses)add(x,"expense",["Expense",x.date,x.category,x.walletClient,x.description,amount(cents(x.amount))].join(" · "),0,0,cents(x.amount));
 const missing=[...saved].filter(([k,id])=>id===ref&&counts.get(k)!==1).length;
 if(missing)feedback.textContent=missing+" missing or ambiguous links excluded. Review before saving.";
 if(!linked.children.length)linked.hidden=true;
 if(!selected.length&&!missing)manage.hidden=true;
 refresh();
}

function fileView(host){
 const c=caseForRef(fileRef);
 if(!c||cases().filter(x=>String(x.cino).toUpperCase()===fileRef.toUpperCase()).length!==1){appendEmpty(host,"Open a saved case from My Cases.");return}
 host.append(heading(partyDisplay(c),[c.cino,c.establishment_name,c.purpose_name].filter(Boolean).join(" · ")));
 const nav=E("div","legal-actions");host.append(nav);
 function tab(id,label){
  const b=B(label,async()=>{if(section===id||!await canLeave())return;section=id;search="";renderView()},section===id?"gold":"light");
  b.setAttribute("aria-pressed",String(section===id));nav.append(b)
 }
 tab("","Summary / सारांश");tab("docs","Documents");tab("finance","Profit & loss");
 for(const key of fileKeys)tab(key,modules.find(m=>m.id===key).name+" ("+linkedRows(key).length+")");
 if(section==="finance"){caseFinance(host);return}
 if(section==="docs"){window.AOPCaseDocuments.mount(host,c,()=>ctx.canSave()&&!busy);return}
 if(section){genericView(host,section);return}
 host.append(B("Scan / OCR / PDF",()=>ctx.showTab("documentStudio")));
 offlinePanel(host,c);
 const history=v6CaseTimeline(c);history.open=true;host.append(history);
 const events=[];
 for(const key of fileKeys)for(const r of linkedRows(key)){
  const day=r.date||String(r.updatedAt||"").slice(0,10);
  if(validDay(day))events.push({day,key,r})
 }
 host.append(heading("File timeline / घटनाक्रम","Register dates or last edit date. Private examination text stays in the register."));
 for(const {day,key,r} of events.sort((a,b)=>b.day.localeCompare(a.day))){
  const item=E("div","legal-record");item.append(E("small","legal-muted",dateLabel(day)+" · "+configs[key].label+(r.date?"":" · edited")),E("strong","",key==="cross"?"Private notes":r.title));host.append(item)
 }
}
function linkedRows(key){return rows(key).filter(r=>String(r.caseRef||"").toUpperCase()===fileRef.toUpperCase())}
function visibleRows(key){return active==="casefile"?linkedRows(key):rows(key)}
function autofill(inputs){
 const c=caseForRef(inputs.caseRef.legalReference());
 if(!c){message("Choose a saved case before filling a draft.",true);return}
 const kind=inputs.kind.value,side=c.representedRole,client=(c.representedPartyNames||[]).join?.(", ")||c.representedPartyName||"[Confirm client]";
 const intro=[kind.toUpperCase()+" — DRAFT FOR ADVOCATE REVIEW",c.establishment_name||"[Court]",window.AOPCaseSearch.number(c),c.cino,partyDisplay(c),"Representing: "+(side||"[Confirm side]"),"Client: "+client,"Advocate: "+(ctx.getData().settings.name||"[Advocate]")];
 const body={
 "Legal notice":"To: [Verify recipient and address]\nSubject: [Subject]\n\nOn instructions from my client, I give notice as follows.\n1. [Facts and dates]\n2. [Obligation and breach]\n3. [Demand and verified time for compliance]\n\n[Date, place and signature]",
 "Affidavit":"I, [deponent, age, occupation and address], solemnly affirm as follows.\n1. [Capacity and personal knowledge]\n2. [Facts and sources of information]\n\nVerification: [Identify paragraphs verified from knowledge or records.]\n[Place, date, deponent and attestation]",
 "Vakalatnama":"I/We, [confirm appointing parties], appoint the advocate identified above to appear for me/us in this matter, subject to [verified authority and prescribed court form].\n\n[Scope and limitations]\n[Date and party signatures]\n[Advocate acceptance and enrolment details]"
 }[kind]||templates[kind]||templates.Other;
 inputs.body.value=[...intro,"",body].join("\n");inputs.body.dispatchEvent(new Event("input",{bubbles:true}))
}

const draftSessionRecovery=new Map();
const draftKey=record=>record?.id||(active==="casefile"?"new:"+fileRef:"new");
function draftRecovery(key){const cloud=ctx.getData().legalDraftRecoveryV1;return draftSessionRecovery.get(key)||(cloud?.recordKey===key&&cloud?.values&&typeof cloud.values==="object"?cloud:null)}
function rememberDraft(key,values){const snapshot={recordKey:key,updatedAt:new Date().toISOString(),values};draftSessionRecovery.set(key,snapshot);while(draftSessionRecovery.size>6)draftSessionRecovery.delete(draftSessionRecovery.keys().next().value);return snapshot}
function switchEditor(host,key,config,record=null){if(busy)return;if(!editor){editForm(host,key,config,record);return}const target=editor;window.AOPDialog.confirm(T("Close this form without saving?")).then(yes=>{if(yes&&!busy&&editor===target){target.remove();editor=null;editForm(host,key,config,record)}})}
function newRecord(key){if(active!==key||!ctx?.canWrite||!configs[key]||!$("legalEditorHost"))return;if(editor){editor.scrollIntoView({block:"nearest"});return}editForm($("legalEditorHost"),key,configs[key])}

const $=id=>document.getElementById(id);
const E=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el};
const L=(tag,cls,text)=>{const el=E(tag,cls,text);if(typeof text==="string"){el.dataset.aopUi=text;window.AOPL10n?.mark(el,text)}return el};
const T=text=>window.AOPL10n?.text(text)||text;
const B=(label,action,kind="light",raw=false)=>{const b=(raw?E:L)("button","btn "+kind,label);b.type="button";b.onclick=action;return b};
const safeString=(v,max=6000)=>typeof v==="string"?v.slice(0,max):"";
const validDay=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s.slice(0,4)>="1900"&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const dayDiff=(a,b)=>validDay(a)&&validDay(b)?Math.round((Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/86400000):null;
function dateLabel(s){return validDay(s)?new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z")):s||"Not recorded"}
const uid=()=>typeof crypto.randomUUID==="function"?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
function root(){const d=ctx.getData().legalWorkspaceV1;if(d===undefined)return {};if(!d||typeof d!=="object"||Array.isArray(d))throw Error("Legal Workspace data is invalid. Export a backup and contact support before changing it.");return d}
function rows(key){const v=root()[key];if(v===undefined)return [];if(!Array.isArray(v)||v.some(x=>!x||typeof x!=="object"||Array.isArray(x)||typeof x.id!=="string"))throw Error("Saved "+key+" records are invalid. Export a backup before editing.");return v}
function message(s,err=false){const target=$("legalStatus");if(target){target.textContent=T(s);target.classList.toggle("legal-error",err)}}
async function update(key,fn){
 if(!ctx.canWrite||!ctx.canSave()||(registers[key]&&window.cloud?.permission!=="owner")){message("Read-only or cloud save unavailable. Export Backup before reloading.",true);return false}
 if(busy)return false;busy=true;
 try{const data=ctx.getData(),old=root(),next=fn(rows(key).slice());if(!Array.isArray(next)||next.length>250)throw Error("Limit of 250 records per tool. Export a backup before reorganizing.");
 if(registers[key]){
 const log=Array.isArray(old.p3Changes)?old.p3Changes.slice(-99):[];
 const before=rows(key),change=next.find(r=>!before.includes(r))||before.find(r=>!next.includes(r));
 if(change)log.push({at:new Date().toISOString(),id:change.id,key,action:next.length>before.length?"add":next.length<before.length?"delete":"edit"});
 data.legalWorkspaceV1={...old,p3Changes:log,[key]:next};
 }else data.legalWorkspaceV1={...old,[key]:next};if(!await ctx.persist()){message("Cloud save failed. Changes remain in this session; export Backup before reloading.",true);return false}message("Saved to your private office.");return true;
 }catch(e){message(e.message||"Unable to save.",true);return false}finally{busy=false}
}
function download(name,body,type="text/plain;charset=utf-8"){const u=URL.createObjectURL(new Blob([body],{type})),a=E("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function csvEncode(x){return '"'+String(x??"").replace(/^[\s]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"'}
function exportRecords(key,config){const data=[config.fields.map(x=>x.label),...visibleRows(key).map(r=>config.fields.map(x=>r[x.key]??""))];download("legal-"+key+".csv","\uFEFF"+data.map(r=>r.map(csvEncode).join(",")).join("\r\n"),"text/csv;charset=utf-8")}
function createField(spec,value,formId){
 const wrap=E("div","legal-field"),label=L("label","",spec.label),el=E(spec.type==="textarea"?"textarea":spec.type==="select"?"select":"input");el.id=formId+"-"+spec.key;label.htmlFor=el.id;
 if(spec.type==="select"){for(const v of spec.options){const o=L("option","",v);o.value=v;el.append(o)}}else if(spec.type!=="textarea"){el.type=spec.type==="case"?"text":spec.type}
 if(spec.type==="textarea"){el.rows=spec.key==="body"?12:4;wrap.classList.add("legal-field-wide")}
 if(spec.type==="text"||spec.type==="case"||spec.type==="textarea")el.maxLength=spec.max||240;
 if(spec.required)el.required=true;
 if(spec.type==="text"||spec.type==="textarea"||spec.type==="case")el.value=safeString(value,spec.max||240);else if(spec.type==="date")el.value=validDay(value)?value:"";else if(spec.type==="time")el.value=/^\d\d:\d\d$/.test(value||"")?value:"";else el.value=spec.options.includes(value)?value:spec.options[0];
 wrap.append(label,el);if(spec.type==="case")bindCasePicker(el,wrap,value);return {wrap,el};
}
function cases(){return Array.isArray(ctx.getData().ecourtCases)?ctx.getData().ecourtCases.filter(c=>c&&c.cino):[]}
function caseForRef(value){return cases().find(c=>String(c.cino).toUpperCase()===String(value??"").trim().toUpperCase())}
function partyDisplay(c){return window.AOPCaseSearch?.parties(c)||[c.petparty_name,c.resparty_name].filter(Boolean).join(" vs ")||"Parties not recorded"}
function referenceDisplay(value){const c=caseForRef(value);return c?(window.AOPCaseSearch?.label(c)||[partyDisplay(c),c.cino].join(" · ")):String(value??"")}
function bindCasePicker(input,container,value){
 const initial=caseForRef(value);let picked=initial?String(initial.cino):"",pickedLabel=initial?referenceDisplay(picked):"";
 input.placeholder="Search applicant or respondent name";input.autocomplete="off";input.maxLength=1000;
 input.value=pickedLabel||safeString(value,240);
 const list=E("div","case-picker-results");list.hidden=true;list.setAttribute("aria-label","Matching saved cases");
 const hint=E("p","case-picker-help","Search by either party name. Choose a result to link the case; other text is kept as a manual reference.");
 function draw(){
  const q=input.value.trim();list.replaceChildren();
  if(picked&&q===pickedLabel){list.hidden=true;return}
  picked="";pickedLabel="";
  const result=window.AOPCaseSearch?.find(cases(),q,"all",10)||cases().filter(c=>referenceDisplay(c.cino).toLowerCase().includes(q.toLowerCase())).slice(0,10);
  if(!result.length){list.hidden=true;return}
  for(const c of result){const opt=E("button","case-picker-option");opt.type="button";opt.append(E("strong","",partyDisplay(c)),E("small","",window.AOPCaseSearch?.distinct(c)||String(c.cino)));opt.onclick=()=>{picked=String(c.cino);pickedLabel=referenceDisplay(picked);input.value=pickedLabel;list.hidden=true;input.dispatchEvent(new Event("change",{bubbles:true}));input.focus()};list.append(opt)}
  list.hidden=false;
 }
 input.oninput=draw;input.onfocus=draw;input.onkeydown=e=>{if(e.key==="Escape")list.hidden=true};
 input.legalReference=()=>{const q=input.value.trim();if(picked&&q===pickedLabel)return picked;const existing=caseForRef(q);return existing?String(existing.cino):q.slice(0,240)};
 container.append(hint,list);return input;
}
function heading(name,desc){const head=E("div","legal-view-head");head.append(L("h2","",name),L("p","legal-muted",desc));return head}
function appendEmpty(host,txt){host.append(L("div","legal-empty",txt))}
function editForm(host,key,config,record=null){
 if(!ctx.canWrite)return;const form=E("form","legal-editor"),titleEl=L("h3","",record?"Edit "+config.label:"New "+config.label);form.append(titleEl);
 const fields=E("div","legal-form-grid"),inputs={};for(const spec of config.fields){const def=record?.[spec.key]??(spec.key==="date"&&["diary","planner","appointment"].includes(key)?ctx.today():""),field=createField(spec,def,"legalEdit");fields.append(field.wrap);inputs[spec.key]=field.el}form.append(fields);
 if(active==="casefile"&&inputs.caseRef){
  inputs.caseRef.value=referenceDisplay(fileRef);inputs.caseRef.readOnly=true;
  inputs.caseRef.onfocus=null;inputs.caseRef.legalReference=()=>fileRef;
  inputs.caseRef.parentElement.querySelector(".case-picker-help").hidden=true;
 }
 if(key==="draft")form.append(B("Auto-fill from case / माहिती भरा",async()=>{
  if(!inputs.body.value.trim()||await window.AOPDialog.confirm("Replace draft text with case details and a fresh outline?"))autofill(inputs)
 }));
 if(key==="draft"){const b=B("Use selected outline",async()=>{if(inputs.body.value.trim()&&!await window.AOPDialog.confirm("Replace the current draft text with the selected outline?"))return;inputs.body.value=templates[inputs.kind.value]||templates.Other;inputs.body.dispatchEvent(new Event("input",{bubbles:true}))});form.append(b)}
 let autosaveTimer=0,autoCloud=false,draftRecordKey=key==="draft"?draftKey(record):null;
 if(key==="draft"){
   const panel=E("div","v6-draft-recovery"),note=E("p","legal-muted","Private recovery keeps a draft during this session. Enable cloud recovery to restore after a reload."),state=E("p","legal-muted");state.setAttribute("role","status");
   const optLabel=E("label","v6-draft-opt"),opt=E("input");opt.type="checkbox";optLabel.append(opt,document.createTextNode(" Auto-save recovery to my private cloud / माझ्या खाजगी क्लाउडमध्ये मसुदा जतन करा"));panel.append(note,optLabel,state);
   const snapshot=()=>{const values={};for(const spec of config.fields){const input=inputs[spec.key],v=spec.type==="case"&&input.legalReference?input.legalReference():input.value;values[spec.key]=String(v||"").slice(0,spec.max||6000)}return rememberDraft(draftRecordKey,values)};
   const saveTemporary=async()=>{if(!form.isConnected||!autoCloud||busy||!ctx.canSave())return;const existing=ctx.getData().legalDraftRecoveryV1;if(existing&&existing.recordKey!==draftRecordKey){opt.checked=false;autoCloud=false;state.textContent="Another recovery draft is saved. Restore or discard it before using cloud recovery for this draft.";return}
     const next=snapshot();ctx.getData().legalDraftRecoveryV1=next;state.textContent="Saving private recovery…";try{const ok=await ctx.persist();if(form.isConnected)state.textContent=ok?"Cloud recovery saved. Final draft still needs Save.":"Cloud recovery could not be saved. Keep this page open."}catch{if(form.isConnected)state.textContent="Cloud recovery could not be saved. Keep this page open."}};
   const schedule=()=>{snapshot();clearTimeout(autosaveTimer);state.textContent="Draft retained in this session.";if(autoCloud)autosaveTimer=setTimeout(saveTemporary,1800)};
   form.addEventListener("input",e=>{if(e.target!==opt&&Object.values(inputs).includes(e.target))schedule()});form.addEventListener("change",e=>{if(e.target!==opt&&Object.values(inputs).includes(e.target))schedule()});
   opt.onchange=()=>{if(!opt.checked){autoCloud=false;clearTimeout(autosaveTimer);return}const other=ctx.getData().legalDraftRecoveryV1;if(other&&other.recordKey!==draftRecordKey){opt.checked=false;state.textContent="A different recovery draft exists. Open that draft to recover it first.";return}autoCloud=true;schedule()};
   const recovery=draftRecovery(draftRecordKey);
   if(recovery){const restore=B("Restore draft / मसुदा परत मिळवा",async()=>{if(!await window.AOPDialog.confirm("Restore temporary draft values into this form?"))return;for(const spec of config.fields){if(typeof recovery.values[spec.key]==="string")inputs[spec.key].value=recovery.values[spec.key]}schedule();state.textContent="Recovery restored. Review and save the final draft.";restore.disabled=true});panel.append(restore);
     panel.append(B("Discard recovery",async()=>{if(!await window.AOPDialog.confirm("Discard the temporary recovery copy? Saved drafts will not be deleted."))return;clearTimeout(autosaveTimer);autoCloud=false;opt.checked=false;draftSessionRecovery.delete(draftRecordKey);const cloud=ctx.getData().legalDraftRecoveryV1;if(cloud?.recordKey===draftRecordKey){if(!ctx.canSave()){state.textContent="Cloud recovery cannot be discarded while saving is unavailable.";return}delete ctx.getData().legalDraftRecoveryV1;if(!await ctx.persist()){ctx.getData().legalDraftRecoveryV1=cloud;state.textContent="Could not discard cloud recovery.";return}}state.textContent="Temporary recovery discarded.";restore.disabled=true}));}
   form.append(panel);
 }
 const buttons=E("div","legal-actions"),submit=L("button","btn gold","Save "+config.label);submit.type="submit";buttons.append(submit,B("Cancel",()=>{clearTimeout(autosaveTimer);form.remove();editor=null}));form.append(buttons);editor=form;
 form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity()||busy)return;const next={...record,id:record?.id||uid(),updatedAt:new Date().toISOString()};for(const spec of config.fields){const input=inputs[spec.key],v=spec.type==="case"&&input.legalReference?input.legalReference():input.value.trim();if(spec.required&&!v){message("Complete "+spec.label,true);return}next[spec.key]=v.slice(0,spec.max||6000)}
 if(registers[key]&&key!=="property"&&!caseForRef(next.caseRef)){message("Select a saved case.",true);return}
 if(key==="copies"&&((next.ready&&next.ready<next.date)||(next.collected&&next.collected<(next.ready||next.date))||(next.status==="Collected"&&!next.collected)||(next.status==="Ready"&&!next.ready))){message("Check certified copy dates and status.",true);return}
 if(key==="roz"&&next.next&&next.next<next.date){message("Next date cannot precede proceedings.",true);return}
 clearTimeout(autosaveTimer);autoCloud=false;submit.disabled=true;const data=ctx.getData(),oldRecovery=data.legalDraftRecoveryV1,clearRecovery=key==="draft"&&oldRecovery?.recordKey===draftRecordKey;if(clearRecovery)delete data.legalDraftRecoveryV1;
 const ok=await update(key,list=>record?list.map(x=>x.id===record.id?next:x):[next,...list]);submit.disabled=false;if(ok){if(key==="draft")draftSessionRecovery.delete(draftRecordKey);form.remove();editor=null;renderView()}else if(clearRecovery)data.legalDraftRecoveryV1=oldRecovery;};
 host.prepend(form);form.scrollIntoView({block:"nearest",behavior:"smooth"});inputs[config.fields[0].key].focus();
}

/* Private receipts are listed from Storage, not embedded in the office JSON. */
const RECEIPT_BUCKET="notice-receipts", RECEIPT_MAX=5*1024*1024, RECEIPT_COUNT=10;
const receiptLocks=new Set();
function receiptPath(record){
 const user=window.cloud?.userId;
 if(!/^[0-9a-f-]{36}$/i.test(user||"")||!/^[a-z0-9_-]{1,100}$/i.test(record.id||""))throw Error("Invalid notice reference. Contact support.");
 return user+"/"+record.id;
}
function receiptBucket(){return window.officeSupabase.storage.from(RECEIPT_BUCKET)}
async function receiptList(record){
 const {data,error}=await receiptBucket().list(receiptPath(record),{limit:100,sortBy:{column:"created_at",order:"desc"}});
 if(error)throw Error(error.message||"Could not load receipts.");
 return (data||[]).filter(o=>o.id&&typeof o.name==="string"&&/^[A-Za-z0-9_-]+__[A-Za-z0-9_.-]+\.(pdf|jpg|png)$/.test(o.name));
}
async function receiptFile(file){
 if(!file||!file.size||file.size>RECEIPT_MAX)throw Error("Choose a PDF, JPG or PNG up to 5 MB.");
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 let ext="",mime="";
 if(bytes.length>=5&&[37,80,68,70,45].every((v,i)=>bytes[i]===v)){ext="pdf";mime="application/pdf"}
 else if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255){ext="jpg";mime="image/jpeg"}
 else if(bytes.length===8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)){ext="png";mime="image/png"}
 else throw Error("Invalid file content. Use PDF, JPG or PNG.");
 const base=(file.name||"receipt").replace(/\.[^.]*$/,"").normalize("NFKD").replace(/[^A-Za-z0-9_.-]/g,"_").replace(/^\.+/,"").slice(0,70)||"receipt";
 return {mime,name:uid()+"__"+base+"."+ext};
}
async function receiptUpload(record,file){
 const meta=await receiptFile(file);
 const path=receiptPath(record)+"/"+meta.name;
 const {error}=await receiptBucket().upload(path,file,{upsert:false,contentType:meta.mime,cacheControl:"0"});
 if(error)throw Error(error.message||"Upload failed.");
 return meta.name;
}
async function receiptRemove(record,name){
 const {data,error}=await receiptBucket().remove([receiptPath(record)+"/"+name]);
 if(error||!data?.length)throw Error(error?.message||"Receipt could not be deleted. Refresh and try again.");
}
function receiptLabel(name){return name.slice(name.indexOf("__")+2)}
function receiptPanel(record){
 const panel=E("details","legal-record"),summary=E("summary","","📎 Receipts / पावत्या"),body=E("div","legal-muted"),list=E("div","legal-record-list"),state=E("p","legal-muted");
 state.setAttribute("role","status");panel.append(summary,body);body.append(state,list);
 const uploader=E("div","legal-actions"),files=E("input"),camera=E("input");files.type=camera.type="file";
 files.accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";files.multiple=true;files.setAttribute("aria-label","Upload receipts / पावती अपलोड");
 camera.accept="image/jpeg,image/png";camera.setAttribute("capture","environment");camera.setAttribute("aria-label","Camera receipt / कॅमेरा");
 files.hidden=camera.hidden=true;
 const isWritable=()=>ctx.canWrite&&ctx.canSave()&&!busy&&!receiptLocks.has(record.id);
 function write(action){
  return async()=>{if(!isWritable()){state.textContent="Read-only, saving unavailable, or another operation is in progress.";return}
   receiptLocks.add(record.id);state.textContent="Working… / प्रक्रिया सुरू";try{await action();await refresh();}catch(e){state.textContent=e.message||"Receipt operation failed.";try{await refresh(false)}catch{}}finally{receiptLocks.delete(record.id)}
  };
 }
 const add=write(async()=>{const batch=[...files.files,...camera.files];files.value=camera.value="";if(!batch.length)return;
  const current=await receiptList(record);if(current.length+batch.length>RECEIPT_COUNT)throw Error("Maximum 10 receipts per notice.");
  for(const file of batch)await receiptFile(file);
  for(const file of batch)await receiptUpload(record,file);
 });
 files.onchange=camera.onchange=add;
 if(ctx.canWrite){uploader.append(B("Upload receipts / पावती अपलोड",()=>files.click(),"gold"),B("Camera / कॅमेरा",()=>camera.click()),files,camera);body.append(uploader,E("p","legal-muted","PDF, JPG, PNG · 5 MB each · up to 10 per notice. Save the notice first."))}
 async function refresh(showStatus=true){
  if(showStatus)state.textContent="Loading private receipts…";
  const items=await receiptList(record);list.replaceChildren();
  if(showStatus)state.textContent=items.length+" receipt(s) / पावत्या";
  for(const item of items){
   const row=E("div","legal-record"),name=receiptLabel(item.name),links=E("div","legal-actions"),buttons=E("div","legal-actions");row.append(E("strong","",name),E("small","legal-muted",item.created_at?new Date(item.created_at).toLocaleString("en-IN"):""),buttons,links);
   async function link(download){
    links.replaceChildren();try{
     const path=receiptPath(record)+"/"+item.name;
     const {data,error}=await receiptBucket().createSignedUrl(path,60,download?{download:name}:{});
     if(error||!data?.signedUrl)throw Error(error?.message||"Could not open receipt.");
     const a=E("a","btn gold",download?"Download now / डाउनलोड":"Open now / पावती पहा");a.href=data.signedUrl;a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";a.target="_blank";if(/Android/i.test(navigator.userAgent))a.target="_self";
     links.append(a);setTimeout(()=>a.remove(),60000);
    }catch(e){state.textContent=e.message||"Could not open receipt."}
   }
   buttons.append(B("View / पहा",()=>link(false)),B("Download / डाउनलोड",()=>link(true)));
   if(ctx.canWrite){
    const replacement=E("input");replacement.type="file";replacement.accept=files.accept;replacement.hidden=true;
    replacement.onchange=write(async()=>{const f=replacement.files?.[0];replacement.value="";if(!f)return;
      if(!await window.AOPDialog.confirm("Replace this receipt? The old file will be deleted only after upload succeeds."))return;
      await receiptUpload(record,f);await receiptRemove(record,item.name);
    });
    buttons.append(B("Replace / बदला",()=>replacement.click()),replacement,B("Delete / हटवा",write(async()=>{if(await window.AOPDialog.confirm("Permanently delete this receipt?"))await receiptRemove(record,item.name)}),"danger"));
   }
   list.append(row);
  }
 }
 panel.ontoggle=()=>{if(panel.open&&!receiptLocks.has(record.id))refresh().catch(e=>{state.textContent=e.message||"Could not load receipts."})};
 return panel;
}
async function noticeCanDelete(record){
 if(receiptLocks.has(record.id)){message("Wait for receipt operation to finish.",true);return false}
 try{if((await receiptList(record)).length){message("Delete all attached receipts before deleting this notice.",true);return false}return true}catch(e){message("Cannot verify attached receipts. Notice was not deleted.",true);return false}
}

function recordCard(key,config,record){
 const card=E("article","legal-record"),top=E("div","legal-record-top");top.append(E("strong","",record.title||"Untitled"));
 if(record.status)top.append(L("span","legal-tag",record.status));card.append(top);
 if(key==="limitation"&&record.status==="Pending"){const d=dayDiff(record.date,ctx.today());if(d!==null)card.append(E("div","legal-deadline"+(d<=0?" is-urgent":""),d===0?"Due today":d<0?Math.abs(d)+" calendar day(s) past the recorded deadline":d+" calendar day(s) remaining"))}
 const details=E("div","legal-record-grid");
 for(const spec of config.fields){if(["title","status"].includes(spec.key)||!record[spec.key])continue;const item=E("div");item.append(L("small","",spec.label),E("span","",spec.type==="date"?dateLabel(record[spec.key]):spec.type==="case"?referenceDisplay(record[spec.key]).slice(0,430):String(record[spec.key]).slice(0,spec.type==="textarea"?180:300)+(spec.type==="textarea"&&String(record[spec.key]).length>180?"…":"")));details.append(item)}
 card.append(details);if(key==="notice")card.append(receiptPanel(record));const actions=E("div","legal-actions");
 if(key==="property")actions.append(B("Download report",()=>download("title-search.txt",["TITLE SEARCH — FOR ADVOCATE REVIEW",...config.fields.map(f=>f.label+"\n"+(record[f.key]||"—"))].join("\n\n"))));
 if(key==="draft")actions.append(B("Download draft",()=>download("legal-draft-"+record.id+".txt",record.body||"")));
 if(ctx.canWrite){actions.append(B("Edit",()=>switchEditor($("legalEditorHost"),key,config,record)));if(config.complete&&record.status!==config.complete)actions.append(B(config.complete==="Filed"?"Mark filed":config.complete==="Collected"?"Mark collected":config.complete==="Closed"?"Mark closed":"Mark completed",async()=>{if(await update(key,list=>list.map(x=>x.id===record.id?{...x,status:config.complete,updatedAt:new Date().toISOString()}:x)))renderView()}));actions.append(B("Delete",async()=>{if(await window.AOPDialog.confirm("Delete this "+config.label.toLowerCase()+"?\n"+T("Delete this record?"))&&(key!=="notice"||await noticeCanDelete(record))&&await update(key,list=>list.filter(x=>x.id!==record.id)))renderView()},"danger"));}
 if(actions.children.length)card.append(actions);return card;
}
function genericView(host,key){
 if(active!=="casefile"&&["evidence","draft","diary","notice"].includes(key)){
 const nav=E("div","legal-actions");host.append(nav);
 for(const id of (key==="draft"?["property","copies"]:["witness","cross","roz","copies","conflicts"]))nav.append(B(modules.find(m=>m.id===id).name,()=>choose(id)));

 if(key==="evidence")nav.append(B("Scan / OCR / PDF",()=>ctx.showTab("documentStudio")))
 }
 const config=configs[key];host.append(heading(modules.find(x=>x.id===key).name,config.intro));
 const tools=E("div","legal-toolbar"),q=E("input");q.type="search";q.placeholder="Search by party name or "+config.label.toLowerCase();q.value=search;q.setAttribute("aria-label",q.placeholder);
 if(ctx.canWrite)tools.append(B("+ New "+config.label,()=>switchEditor($("legalEditorHost"),key,config),"gold"));tools.append(q,B("Export CSV",()=>exportRecords(key,config)));host.append(tools);
 const formHost=E("div");formHost.id="legalEditorHost";host.append(formHost);const list=E("div","legal-record-list");host.append(list);
 function refresh(){const raw=visibleRows(key),term=q.value.toLowerCase().trim();search=q.value;const data=raw.filter(r=>!term||config.fields.some(f=>String(r[f.key]??"").toLowerCase().includes(term)||(f.type==="case"&&caseForRef(r[f.key])&&(window.AOPCaseSearch?.score(caseForRef(r[f.key]),q.value,"all")||0)>0)));data.sort((a,b)=>config.sort?(String(a[config.sort]||"9999").localeCompare(String(b[config.sort]||"9999"))*(config.newest?-1:1)):String(b.updatedAt||"").localeCompare(String(a.updatedAt||"")));list.replaceChildren();if(!data.length)appendEmpty(list,raw.length?"No matching records.":"No "+config.label.toLowerCase()+" records yet.");for(const r of data)list.append(recordCard(key,config,r))}
 q.oninput=refresh;refresh();
}
const standardTasks=["Vakalatnama / authority","Client documents","Evidence and exhibit list","Pleadings / application","Arguments and hearing preparation"];
function prepView(host){
 host.append(heading("Case Preparation","Search by party name and choose a saved case, or enter a manual reference. Customize the checklist privately."));
 const controls=E("div","legal-toolbar"),picker=E("div","case-picker"),input=E("input");input.setAttribute("aria-label","Party name / case reference");picker.append(input);bindCasePicker(input,picker,selectedPrep);
 const set=()=>{selectedPrep=input.legalReference();if(selectedPrep)renderView();else message("Choose a case or enter a case reference.",true)};
 controls.append(picker,B("Open checklist",set,"gold"));const pickerKey=input.onkeydown;input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();set()}else pickerKey?.(e)};host.append(controls);
 const saved=rows("preparation");if(saved.length){const list=E("div","legal-actions");for(const r of saved.slice(0,25))list.append(B(referenceDisplay(r.caseRef)||"Checklist",()=>{selectedPrep=r.caseRef;renderView()},"light",true));host.append(list)}
 if(!selectedPrep){appendEmpty(host,"Select or enter a case first.");return}
 const record=saved.find(x=>x.caseRef===selectedPrep);if(!record){appendEmpty(host,"No checklist has been started for this case.");if(ctx.canWrite)host.append(B("Start checklist",async()=>{if(await update("preparation",list=>list.some(x=>x.caseRef===selectedPrep)?list:[{id:uid(),caseRef:selectedPrep,tasks:standardTasks.map(label=>({id:uid(),label,done:false}))},...list]))renderView()},"gold"));return}
 const tasks=Array.isArray(record.tasks)?record.tasks.filter(t=>t&&typeof t.id==="string"&&typeof t.label==="string"):[],count=tasks.filter(t=>t.done===true).length,pct=tasks.length?Math.round(count/tasks.length*100):0;
 const card=E("div","legal-record"),line=E("div","legal-record-top");line.append(E("strong","",referenceDisplay(record.caseRef)),E("span","legal-tag",pct+"% ready"));card.append(line);const bar=E("div","legal-progress"),fill=E("span");fill.style.width=pct+"%";bar.setAttribute("role","progressbar");bar.setAttribute("aria-valuenow",String(pct));bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");bar.setAttribute("aria-label","Preparation progress");bar.append(fill);card.append(bar);
 const modify=async fn=>{if(await update("preparation",list=>list.map(x=>x.id===record.id?{...x,tasks:fn(tasks.slice())}:x)))renderView()};
 for(const t of tasks){const row=E("div","legal-check-row"),label=E("label"),check=E("input");check.type="checkbox";check.checked=t.done===true;check.disabled=!ctx.canWrite;check.onchange=()=>modify(arr=>arr.map(x=>x.id===t.id?{...x,done:check.checked}:x));label.append(check,E("span","",t.label));row.append(label);if(ctx.canWrite)row.append(B("Remove",async()=>{if(await window.AOPDialog.confirm("Remove this checklist item?"))modify(arr=>arr.filter(x=>x.id!==t.id))}));card.append(row)}
 if(ctx.canWrite){const add=E("div","legal-toolbar"),task=E("input");task.placeholder="New checklist item";task.maxLength=200;task.setAttribute("aria-label","New checklist item");add.append(task,B("Add item",()=>{const label=task.value.trim();if(label&&tasks.length<80)modify(arr=>[...arr,{id:uid(),label,done:false}]);else message("Enter an item (maximum 80 items).",true)},"gold"));card.append(add)}
 host.append(card)
}
const arithmetic={
 interest:(p,r,y)=>p*r*y/100,
 percent:(p,r)=>p*r/100,
 area:(q,from,to)=>q*from/to,
 days:(d,n)=>{if(!validDay(d)||!Number.isInteger(n)||Math.abs(n)>36500)throw Error("Enter a valid base date and whole calendar days.");const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
};
function calcView(host){
 host.append(heading("Legal Calculators","Arithmetic helpers only. These do not determine legal limitation, statutory court fees, stamp duty, interest entitlement or land records. Verify the applicable rules independently."));
 const options=[["interest","Simple interest"],["fee","Court fee estimate (your rate)"],["stamp","Stamp duty estimate (your rate)"],["area","Area conversion"],["days","Calendar date addition"]],select=E("select");select.setAttribute("aria-label","Calculator type");for(const [v,n] of options){const o=L("option","",n);o.value=v;select.append(o)}host.append(select);const target=E("div","legal-calc");host.append(target);
 function draw(){target.replaceChildren();const key=select.value,form=E("form","legal-editor"),grid=E("div","legal-form-grid"),v={},specs=key==="interest"?[["principal","Principal amount ₹","number"],["rate","Annual rate %","number"],["years","Years","number"]]:key==="fee"||key==="stamp"?[["principal","Assessable amount ₹","number"],["rate","Rate % (enter verified rate)","number"]]:key==="area"?[["amount","Area","number"],["from","From unit","unit"],["to","To unit","unit"]]:[["date","Base date","date"],["days","Calendar days to add","number"]];
 const units=[["1","Square feet"],["10.7639104167","Square metres"],["43560","Acre"],["107639.104167","Hectare"],["1089","Guntha (40 per acre convention)"]];
 for(const [id,label,type] of specs){const field=E("div","legal-field"),l=L("label","",label),el=E(type==="unit"?"select":"input");el.id="legalCalc-"+id;l.htmlFor=el.id;el.required=true;if(type==="unit"){for(const [factor,n] of units){const o=L("option","",n);o.value=factor;el.append(o)}if(id==="to")el.value="10.7639104167"}else{el.type=type;if(type==="number"){el.step=id==="days"?"1":"any";if(id!=="days")el.min="0";el.max=id==="days"?"36500":"1000000000000"}if(id==="date")el.value=ctx.today()}field.append(l,el);grid.append(field);v[id]=el}
 const go=L("button","btn gold","Calculate");go.type="submit";const out=E("div","legal-result");out.setAttribute("role","status");form.append(grid,go,out);form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;try{const n=id=>Number(v[id].value),rupee=x=>"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:2,minimumFractionDigits:2});let ans="",num;
 if(key==="interest"){num=arithmetic.interest(n("principal"),n("rate"),n("years"));ans="Simple interest: "+rupee(num)+" · Principal + interest: "+rupee(n("principal")+num)}
 else if(key==="fee"||key==="stamp"){num=arithmetic.percent(n("principal"),n("rate"));ans="Arithmetic estimate at your entered rate: "+rupee(num)}
 else if(key==="area"){num=arithmetic.area(n("amount"),n("from"),n("to"));ans="Converted area: "+num.toLocaleString("en-IN",{maximumFractionDigits:6})+" "+v.to.options[v.to.selectedIndex].textContent}
 else ans="Calendar result (not a legal deadline): "+dateLabel(arithmetic.days(v.date.value,n("days")));
 if(num!==undefined&&!Number.isFinite(num))throw Error("Calculation exceeds numeric range.");out.textContent=ans}catch(err){out.textContent=err.message}};target.append(form)}
 select.onchange=draw;draw();
}
function renderView(){
 stopBriefRefresh();
 if(!ctx)return;const host=$("legalToolContent"),catalog=$("legalCatalog");if(!host||!catalog)return;editor=null;const direct=!!$("homeLegalGrid");catalog.hidden=direct||!!active;host.hidden=!active;host.replaceChildren();if($("legalBack"))$("legalBack").hidden=direct||!active;const current=modules.find(x=>x.id===active);const toolLabel=current?current.name:"All tools";$("legalSelected").textContent=toolLabel;$("legalSelected").dataset.aopUi=toolLabel;window.AOPL10n?.mark($("legalSelected"),toolLabel);
 try{if((registers[active]||["casefile","conflicts"].includes(active))&&window.cloud?.permission!=="owner"){appendEmpty(host,"Office owner access required.");return}if(!active){if(!direct)renderCatalog();return}if(active==="casefile")fileView(host);else if(active==="conflicts")conflictView(host);else if(active==="preparation")prepView(host);else if(active==="calculator")calcView(host);else if(configs[active])genericView(host,active)}
 catch(e){host.append(E("div","legal-empty",e.message||"Unable to load this tool."));message("Please export a backup before changing invalid data.",true)}
}
function hasTool(id){return modules.some(x=>x.id===id)}
function dismissEditor(){if(busy)return true;if(!editor)return false;const target=editor;window.AOPDialog.confirm(T("Close this form without saving?")).then(yes=>{if(yes&&!busy&&editor===target){target.remove();editor=null;}});return true}
function canLeave(){if(busy){message("Saving… please wait.");return false}if(!editor)return true;const target=editor;return window.AOPDialog.confirm(T("Leave without saving?")).then(yes=>yes&&!busy&&editor===target)}
function choose(id){if(!hasTool(id))id="";if(ctx.navigateTool){ctx.navigateTool(id);return}const allowed=canLeave();if(allowed&&typeof allowed.then==="function")allowed.then(yes=>{if(yes)setTool(id)});else if(allowed)setTool(id)}
function setTool(id){section="";active=hasTool(id)?id:"";search="";message("");renderView()}
function renderCatalog(){const catalog=$("legalCatalog");catalog.replaceChildren();for(const [label,group] of [["Smart legal gadgets",modules.slice(0,5)],["Professional tools",modules.slice(5)]]){catalog.append(L("h3","",label));const grid=E("div","legal-catalog-grid");for(const m of group){const b=E("button","legal-tile");b.type="button";b.onclick=()=>choose(m.id);const label=E("div");label.append(L("strong","",m.name),L("small","",m.desc));b.append(label,E("span","legal-arrow","›"));grid.append(b)}catalog.append(grid)}}
function start(options){
 if(ctx||!$("legalWorkspace"))return;ctx=options;
 if($("legalBack"))$("legalBack").onclick=()=>{if(!dismissEditor()){if(ctx.goBack)ctx.goBack();else choose("")}};
 if($("legalHomeShortcut"))$("legalHomeShortcut").onclick=()=>options.showTab("legalWorkspace");
 const grid=$("homeLegalGrid");
 if(grid)for(const b of grid.querySelectorAll("[data-legal-tool]")){const id=b.dataset.legalTool;if(hasTool(id))b.onclick=()=>choose(id);else b.disabled=true}
 renderView();
}
window.AOPLegalTools={
 showBoardSection(c,tool){
  if(window.cloud?.permission!=="owner"||!c?.cino)return;
  if(tool==="docs"&&active==="casefile"){fileRef=String(c.cino);section="docs";renderView()}
  if(tool==="preparation"&&active==="preparation"){selectedPrep=String(c.cino);renderView()}
 },openFile(c){fileRef=String(c.cino);choose("casefile")},start,render:renderView,setTool,hasTool,dismissEditor,canLeave,newRecord};
})();



