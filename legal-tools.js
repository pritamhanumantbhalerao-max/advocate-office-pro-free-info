"use strict";
(()=>{
const modules=[
 {id:"limitation",name:"Limitation Tracker",mr:"अंतिम तारखा",desc:"Record and track verified filing deadlines.",mark:"01"},
 {id:"preparation",name:"Case Preparation",mr:"केसची तयारी",desc:"Case-wise checklists and progress.",mark:"02"},
 {id:"draft",name:"Drafting Studio",mr:"कायदेशीर मसुदे",desc:"Editable drafting outlines and saved drafts.",mark:"03"},
 {id:"research",name:"Legal Research",mr:"कायदे व न्यायनिर्णय",desc:"Official portals and private research notes.",mark:"04"},
 {id:"evidence",name:"Evidence Register",mr:"पुरावे व दस्तऐवज",desc:"Exhibit, document and original-copy records.",mark:"05"},
 {id:"planner",name:"Daily Planner",mr:"दैनंदिन कामे",desc:"Track daily work and completion.",mark:"06"},
 {id:"calculator",name:"Legal Calculators",mr:"गणना",desc:"Interest, area, fee estimates and date arithmetic.",mark:"07"},
 {id:"appointment",name:"Appointments",mr:"पक्षकार भेटी",desc:"Schedule and track private client meetings.",mark:"08"},
 {id:"notice",name:"Notice Tracker",mr:"नोटीस नोंदी",desc:"Track dispatch, delivery and replies.",mark:"09"},
 {id:"diary",name:"Legal Diary",mr:"खाजगी नोंदी",desc:"Case-related diary and private notes.",mark:"10"},
 {id:"copy",name:"Certified Copies",mr:"प्रमाणित प्रती",desc:"Track copy applications and collection.",mark:"11"},
 {id:"ai",name:"AI Legal Assistant",mr:"AI सहाय्य",desc:"Privacy-safe prompt builder for ChatGPT.",mark:"12"}
];
const f=(key,label,type="text",required=false,extra={})=>({key,label,type,required,...extra});
const ref=f("caseRef","Case / CNR reference","case");
const note=f("notes","Notes / नोंदी","textarea",false,{max:4000});
const title=f("title","Title / विषय","text",true);
const status=(values)=>f("status","Status","select",true,{options:values});
const configs={
 limitation:{label:"Deadline",intro:"Enter the deadline after verifying the applicable law, court rules, exclusions and extensions. Countdown is calendar-day arithmetic only, not a legal limitation opinion.",fields:[title,ref,f("date","Verified filing deadline","date",true),f("source","Rule / order / verification reference"),status(["Pending","Filed","Closed"]),note],sort:"date",complete:"Filed"},
 evidence:{label:"Document",intro:"Metadata and location/reference only. Actual files are not uploaded to the cloud by this register.",fields:[title,ref,f("exhibit","Exhibit number"),f("location","Original / copy location or file reference"),f("date","Received / filing date","date"),status(["Pending","Received","Filed","Returned"]),note],sort:"date",complete:"Filed"},
 planner:{label:"Task",intro:"Private task list; these are saved tasks, not automatic device notifications.",fields:[title,ref,f("date","Date","date",true),f("time","Time","time"),f("priority","Priority","select",true,{options:["Normal","High","Urgent"]}),status(["Pending","In progress","Completed"]),note],sort:"date",complete:"Completed"},
 appointment:{label:"Appointment",intro:"Private appointment register. No calendar invitations or messages are sent automatically.",fields:[f("title","Client / appointment name","text",true),ref,f("date","Meeting date","date",true),f("time","Meeting time","time"),f("location","Location / meeting mode"),status(["Scheduled","Completed","Cancelled"]),note],sort:"date",complete:"Completed"},
 notice:{label:"Notice",intro:"Track notices manually. Saving a record does not send or deliver a legal notice.",fields:[title,ref,f("recipient","Recipient / पक्षकार"),f("date","Dispatch date","date"),f("mode","Method / tracking number"),f("delivery","Delivery / acknowledgment date","date"),f("reply","Reply deadline (verified by you)","date"),status(["Draft","Sent","Delivered","Replied","Closed"]),note],sort:"date",complete:"Closed"},
 diary:{label:"Diary entry",intro:"Private notes linked to your case. These entries stay in the signed-in office.",fields:[title,ref,f("date","Entry date","date",true),f("notes","Diary note","textarea",true,{max:6000})],sort:"date",newest:true},
 copy:{label:"Copy application",intro:"Track certified copy applications manually; this does not submit an application to a court.",fields:[title,ref,f("court","Court"),f("reference","Application / receipt number"),f("date","Application date","date",true),f("ready","Ready / collection date","date"),status(["Applied","Processing","Ready","Collected"]),note],sort:"date",complete:"Collected"},
 research:{label:"Research note",intro:"Save citation details and private notes. Verify the current law and the full judgment at an official source.",fields:[title,ref,f("citation","Citation / section"),f("reference","Reference URL (stored as text)"),f("date","Checked on","date"),note],sort:"date",newest:true},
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
const links=[
 ["India Code","Acts, sections and subordinate legislation","https://indiacode.gov.in/"],
 ["Supreme Court of India","Official judgments and orders search","https://verdictfinder.sci.gov.in/elk_frontend/index.php"],
 ["Bombay High Court","Official judgments and orders","https://bombayhighcourt.gov.in/bhc/judgments"],
 ["eCourts Services","District and taluka court case search","https://services.ecourts.gov.in/ecourtindia_v6/"]
];
let ctx,active="",busy=false,search="",selectedPrep="",editor=null;
const $=id=>document.getElementById(id);
const E=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el};
const B=(label,action,kind="light")=>{const b=E("button","btn "+kind,label);b.type="button";b.onclick=action;return b};
const safeString=(v,max=6000)=>typeof v==="string"?v.slice(0,max):"";
const validDay=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s.slice(0,4)>="1900"&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const dayDiff=(a,b)=>validDay(a)&&validDay(b)?Math.round((Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/86400000):null;
function dateLabel(s){return validDay(s)?new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z")):s||"Not recorded"}
const uid=()=>typeof crypto.randomUUID==="function"?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
function root(){const d=ctx.getData().legalWorkspaceV1;if(d===undefined)return {};if(!d||typeof d!=="object"||Array.isArray(d))throw Error("Legal Workspace data is invalid. Export a backup and contact support before changing it.");return d}
function rows(key){const v=root()[key];if(v===undefined)return [];if(!Array.isArray(v)||v.some(x=>!x||typeof x!=="object"||Array.isArray(x)||typeof x.id!=="string"))throw Error("Saved "+key+" records are invalid. Export a backup before editing.");return v}
function message(s,err=false){const target=$("legalStatus");if(target){target.textContent=s;target.classList.toggle("legal-error",err)}}
async function update(key,fn){
 if(!ctx.canWrite||!ctx.canSave()){message("Read-only or cloud save unavailable. Export Backup before reloading.",true);return false}
 if(busy)return false;busy=true;
 try{const data=ctx.getData(),old=root(),next=fn(rows(key).slice());if(!Array.isArray(next)||next.length>250)throw Error("Limit of 250 records per tool. Export a backup before reorganizing.");
 data.legalWorkspaceV1={...old,[key]:next};if(!await ctx.persist()){message("Cloud save failed. Changes remain in this session; export Backup before reloading.",true);return false}message("Saved to your private office.");return true;
 }catch(e){message(e.message||"Unable to save.",true);return false}finally{busy=false}
}
function download(name,body,type="text/plain;charset=utf-8"){const u=URL.createObjectURL(new Blob([body],{type})),a=E("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function csvEncode(x){return '"'+String(x??"").replace(/^[\s]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"'}
function exportRecords(key,config){const data=[config.fields.map(x=>x.label),...rows(key).map(r=>config.fields.map(x=>r[x.key]??""))];download("legal-"+key+".csv","\uFEFF"+data.map(r=>r.map(csvEncode).join(",")).join("\r\n"),"text/csv;charset=utf-8")}
function createField(spec,value,formId){
 const wrap=E("div","legal-field"),label=E("label","",spec.label),el=E(spec.type==="textarea"?"textarea":spec.type==="select"?"select":"input");el.id=formId+"-"+spec.key;label.htmlFor=el.id;
 if(spec.type==="select"){for(const v of spec.options){const o=E("option","",v);o.value=v;el.append(o)}}else if(spec.type!=="textarea"){el.type=spec.type==="case"?"text":spec.type}
 if(spec.type==="case"){el.setAttribute("list","legalCaseOptions");}
 if(spec.type==="textarea"){el.rows=spec.key==="body"?12:4;wrap.classList.add("legal-field-wide")}
 if(spec.type==="text"||spec.type==="case"||spec.type==="textarea")el.maxLength=spec.max||240;
 if(spec.required)el.required=true;
 if(spec.type==="text"||spec.type==="textarea"||spec.type==="case")el.value=safeString(value,spec.max||240);else if(spec.type==="date")el.value=validDay(value)?value:"";else if(spec.type==="time")el.value=/^\d\d:\d\d$/.test(value||"")?value:"";else el.value=spec.options.includes(value)?value:spec.options[0];
 wrap.append(label,el);return {wrap,el};
}
function datalist(){
 const list=E("datalist");list.id="legalCaseOptions";for(const c of (ctx.getData().ecourtCases||[]).slice(0,1000)){if(!c||!c.cino)continue;const o=E("option");o.value=String(c.cino);o.label=[c.type_name,c.reg_no,c.reg_year,c.petparty_name].filter(Boolean).join(" ");list.append(o)}return list;
}
function heading(name,desc){const head=E("div","legal-view-head");head.append(E("h2","",name),E("p","legal-muted",desc));return head}
function appendEmpty(host,txt){host.append(E("div","legal-empty",txt))}
function editForm(host,key,config,record=null){
 if(!ctx.canWrite)return;const form=E("form","legal-editor"),titleEl=E("h3","",record?"Edit "+config.label:"New "+config.label);form.append(titleEl);
 const fields=E("div","legal-form-grid"),inputs={};for(const spec of config.fields){const def=record?.[spec.key]??(spec.key==="date"&&["diary","planner","appointment","research","copy"].includes(key)?ctx.today():""),field=createField(spec,def,"legalEdit");fields.append(field.wrap);inputs[spec.key]=field.el}form.append(fields,datalist());
 if(key==="draft"){const b=B("Use selected outline",()=>{if(inputs.body.value.trim()&&!confirm("Replace the current draft text with the selected outline?"))return;inputs.body.value=templates[inputs.kind.value]||templates.Other});form.append(b)}
 const buttons=E("div","legal-actions"),submit=E("button","btn gold","Save "+config.label);submit.type="submit";buttons.append(submit,B("Cancel",()=>{form.remove();editor=null}));form.append(buttons);editor=form;
 form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity()||busy)return;const next={id:record?.id||uid(),updatedAt:new Date().toISOString()};for(const spec of config.fields){const v=inputs[spec.key].value.trim();if(spec.required&&!v){message("Complete "+spec.label,true);return}next[spec.key]=v.slice(0,spec.max||6000)}
 submit.disabled=true;const ok=await update(key,list=>record?list.map(x=>x.id===record.id?next:x):[next,...list]);submit.disabled=false;if(ok){form.remove();editor=null;renderView()}};
 host.prepend(form);form.scrollIntoView({block:"nearest",behavior:"smooth"});inputs[config.fields[0].key].focus();
}
function recordCard(key,config,record){
 const card=E("article","legal-record"),top=E("div","legal-record-top");top.append(E("strong","",record.title||"Untitled"));
 if(record.status)top.append(E("span","legal-tag",record.status));card.append(top);
 if(key==="limitation"&&record.status==="Pending"){const d=dayDiff(record.date,ctx.today());if(d!==null)card.append(E("div","legal-deadline"+(d<=0?" is-urgent":""),d===0?"Due today":d<0?Math.abs(d)+" calendar day(s) past the recorded deadline":d+" calendar day(s) remaining"))}
 const details=E("div","legal-record-grid");
 for(const spec of config.fields){if(["title","status"].includes(spec.key)||!record[spec.key])continue;const item=E("div");item.append(E("small","",spec.label),E("span","",spec.type==="date"?dateLabel(record[spec.key]):String(record[spec.key]).slice(0,spec.type==="textarea"?180:300)+(spec.type==="textarea"&&String(record[spec.key]).length>180?"…":"")));details.append(item)}
 card.append(details);const actions=E("div","legal-actions");
 if(key==="draft")actions.append(B("Download draft",()=>download("legal-draft-"+record.id+".txt",record.body||"")));
 if(ctx.canWrite){actions.append(B("Edit",()=>{editor?.remove();editForm($("legalEditorHost"),key,config,record)}));if(config.complete&&record.status!==config.complete)actions.append(B(config.complete==="Filed"?"Mark filed":config.complete==="Collected"?"Mark collected":config.complete==="Closed"?"Mark closed":"Mark completed",async()=>{if(await update(key,list=>list.map(x=>x.id===record.id?{...x,status:config.complete,updatedAt:new Date().toISOString()}:x)))renderView()}));actions.append(B("Delete",async()=>{if(confirm("Delete this "+config.label.toLowerCase()+"?")&&await update(key,list=>list.filter(x=>x.id!==record.id)))renderView()},"danger"));}
 if(actions.children.length)card.append(actions);return card;
}
function genericView(host,key){
 const config=configs[key];host.append(heading(modules.find(x=>x.id===key).name,config.intro));
 if(key==="research"){const grid=E("div","legal-link-grid");for(const [name,desc,url] of links){const card=E("a","legal-link");card.href=url;card.target="_blank";card.rel="noopener noreferrer";card.append(E("strong","",name),E("span","",desc));grid.append(card)}host.append(grid)}
 const tools=E("div","legal-toolbar"),q=E("input");q.type="search";q.placeholder="Search saved "+config.label.toLowerCase()+"s";q.value=search;q.setAttribute("aria-label",q.placeholder);
 if(ctx.canWrite)tools.append(B("+ New "+config.label,()=>{editor?.remove();editForm($("legalEditorHost"),key,config)},"gold"));tools.append(q,B("Export CSV",()=>exportRecords(key,config)));host.append(tools);
 const formHost=E("div");formHost.id="legalEditorHost";host.append(formHost);const list=E("div","legal-record-list");host.append(list);
 function refresh(){const raw=rows(key),term=q.value.toLowerCase().trim();search=q.value;const data=raw.filter(r=>!term||config.fields.some(f=>String(r[f.key]??"").toLowerCase().includes(term)));data.sort((a,b)=>config.sort?(String(a[config.sort]||"9999").localeCompare(String(b[config.sort]||"9999"))*(config.newest?-1:1)):String(b.updatedAt||"").localeCompare(String(a.updatedAt||"")));list.replaceChildren();if(!data.length)appendEmpty(list,raw.length?"No matching records.":"No "+config.label.toLowerCase()+" records yet.");for(const r of data)list.append(recordCard(key,config,r))}
 q.oninput=refresh;refresh();
}
const standardTasks=["Vakalatnama / authority","Client documents","Evidence and exhibit list","Pleadings / application","Arguments and hearing preparation"];
function prepView(host){
 host.append(heading("Case Preparation","Choose a saved case or enter a case reference. Customize the checklist and record actual preparation privately."));
 const controls=E("div","legal-toolbar"),input=E("input");input.placeholder="Case CNR / reference";input.setAttribute("aria-label","Case reference");input.setAttribute("list","legalCaseOptions");input.maxLength=150;input.value=selectedPrep;
 const set=()=>{selectedPrep=input.value.trim();if(selectedPrep)renderView();else message("Enter a case reference.",true)};
 controls.append(input,B("Open checklist",set,"gold"));input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();set()}};host.append(controls,datalist());
 const saved=rows("preparation");if(saved.length){const list=E("div","legal-actions");for(const r of saved.slice(0,25))list.append(B(r.caseRef||"Checklist",()=>{selectedPrep=r.caseRef;renderView()}));host.append(list)}
 if(!selectedPrep){appendEmpty(host,"Select or enter a case first.");return}
 const record=saved.find(x=>x.caseRef===selectedPrep);if(!record){appendEmpty(host,"No checklist has been started for this case.");if(ctx.canWrite)host.append(B("Start checklist",async()=>{if(await update("preparation",list=>list.some(x=>x.caseRef===selectedPrep)?list:[{id:uid(),caseRef:selectedPrep,tasks:standardTasks.map(label=>({id:uid(),label,done:false}))},...list]))renderView()},"gold"));return}
 const tasks=Array.isArray(record.tasks)?record.tasks.filter(t=>t&&typeof t.id==="string"&&typeof t.label==="string"):[],count=tasks.filter(t=>t.done===true).length,pct=tasks.length?Math.round(count/tasks.length*100):0;
 const card=E("div","legal-record"),line=E("div","legal-record-top");line.append(E("strong","",record.caseRef),E("span","legal-tag",pct+"% ready"));card.append(line);const bar=E("div","legal-progress"),fill=E("span");fill.style.width=pct+"%";bar.setAttribute("role","progressbar");bar.setAttribute("aria-valuenow",String(pct));bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");bar.setAttribute("aria-label","Preparation progress");bar.append(fill);card.append(bar);
 const modify=async fn=>{if(await update("preparation",list=>list.map(x=>x.id===record.id?{...x,tasks:fn(tasks.slice())}:x)))renderView()};
 for(const t of tasks){const row=E("div","legal-check-row"),label=E("label"),check=E("input");check.type="checkbox";check.checked=t.done===true;check.disabled=!ctx.canWrite;check.onchange=()=>modify(arr=>arr.map(x=>x.id===t.id?{...x,done:check.checked}:x));label.append(check,E("span","",t.label));row.append(label);if(ctx.canWrite)row.append(B("Remove",()=>{if(confirm("Remove this checklist item?"))modify(arr=>arr.filter(x=>x.id!==t.id))}));card.append(row)}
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
 const options=[["interest","Simple interest"],["fee","Court fee estimate (your rate)"],["stamp","Stamp duty estimate (your rate)"],["area","Area conversion"],["days","Calendar date addition"]],select=E("select");select.setAttribute("aria-label","Calculator type");for(const [v,n] of options){const o=E("option","",n);o.value=v;select.append(o)}host.append(select);const target=E("div","legal-calc");host.append(target);
 function draw(){target.replaceChildren();const key=select.value,form=E("form","legal-editor"),grid=E("div","legal-form-grid"),v={},specs=key==="interest"?[["principal","Principal amount ₹","number"],["rate","Annual rate %","number"],["years","Years","number"]]:key==="fee"||key==="stamp"?[["principal","Assessable amount ₹","number"],["rate","Rate % (enter verified rate)","number"]]:key==="area"?[["amount","Area","number"],["from","From unit","unit"],["to","To unit","unit"]]:[["date","Base date","date"],["days","Calendar days to add","number"]];
 const units=[["1","Square feet"],["10.7639104167","Square metres"],["43560","Acre"],["107639.104167","Hectare"],["1089","Guntha (40 per acre convention)"]];
 for(const [id,label,type] of specs){const field=E("div","legal-field"),l=E("label","",label),el=E(type==="unit"?"select":"input");el.id="legalCalc-"+id;l.htmlFor=el.id;el.required=true;if(type==="unit"){for(const [factor,n] of units){const o=E("option","",n);o.value=factor;el.append(o)}if(id==="to")el.value="10.7639104167"}else{el.type=type;if(type==="number"){el.step=id==="days"?"1":"any";if(id!=="days")el.min="0";el.max=id==="days"?"36500":"1000000000000"}if(id==="date")el.value=ctx.today()}field.append(l,el);grid.append(field);v[id]=el}
 const go=E("button","btn gold","Calculate");go.type="submit";const out=E("div","legal-result");out.setAttribute("role","status");form.append(grid,go,out);form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;try{const n=id=>Number(v[id].value),rupee=x=>"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:2,minimumFractionDigits:2});let ans="",num;
 if(key==="interest"){num=arithmetic.interest(n("principal"),n("rate"),n("years"));ans="Simple interest: "+rupee(num)+" · Principal + interest: "+rupee(n("principal")+num)}
 else if(key==="fee"||key==="stamp"){num=arithmetic.percent(n("principal"),n("rate"));ans="Arithmetic estimate at your entered rate: "+rupee(num)}
 else if(key==="area"){num=arithmetic.area(n("amount"),n("from"),n("to"));ans="Converted area: "+num.toLocaleString("en-IN",{maximumFractionDigits:6})+" "+v.to.options[v.to.selectedIndex].textContent}
 else ans="Calendar result (not a legal deadline): "+dateLabel(arithmetic.days(v.date.value,n("days")));
 if(num!==undefined&&!Number.isFinite(num))throw Error("Calculation exceeds numeric range.");out.textContent=ans}catch(err){out.textContent=err.message}};target.append(form)}
 select.onchange=draw;draw();
}
function aiView(host){
 host.append(heading("AI Legal Assistant","Build a privacy-safe prompt and open ChatGPT. No AI model/API is connected inside this office and no client or case data is sent automatically."));
 const select=E("select");select.setAttribute("aria-label","AI task");for(const x of ["Draft outline","Research questions","Document review checklist","Case preparation checklist"]){const o=E("option","",x);o.value=x;select.append(o)}
 const label=E("label","","Sanitized issue / generic legal question"),input=E("textarea");input.id="legalAiInput";label.htmlFor=input.id;input.maxLength=2500;input.placeholder="Use placeholders. Do not enter client names, addresses, CNR, confidential facts, passwords or documents.";input.rows=5;
 const out=E("textarea");out.readOnly=true;out.rows=8;out.setAttribute("aria-label","Prepared prompt");const prepare=()=>{const issue=input.value.trim();out.value="Task: "+select.value+"\nJurisdiction: India (specify state/court if relevant).\nIssue: "+(issue||"[Describe only the anonymized issue here]")+"\nProvide an outline and questions to verify. Do not invent provisions, judgments or dates; identify uncertainties and recommend checking primary sources. This is drafting/research assistance, not final professional advice."};
 const actions=E("div","legal-actions"),open=E("a","btn light","Open ChatGPT");open.href="https://chatgpt.com/";open.target="_blank";open.rel="noopener noreferrer";actions.append(B("Prepare prompt",prepare,"gold"),B("Copy prompt",async()=>{if(!out.value)prepare();try{await navigator.clipboard.writeText(out.value);message("Prompt copied. Review it before pasting into ChatGPT.")}catch{out.focus();out.select();message("Select and copy the prepared text manually.")}}),open);host.append(select,label,input,actions,out,E("p","legal-muted","The prompt stays local until you copy it and choose to paste/send it yourself."));
}
function renderView(){
 if(!ctx)return;const host=$("legalToolContent"),catalog=$("legalCatalog");if(!host||!catalog)return;editor=null;catalog.hidden=!!active;host.hidden=!active;host.replaceChildren();$("legalBack").hidden=!active;const current=modules.find(x=>x.id===active);$("legalSelected").textContent=current?current.name:"All tools";
 try{if(!active){renderCatalog();return}if(active==="preparation")prepView(host);else if(active==="calculator")calcView(host);else if(active==="ai")aiView(host);else if(configs[active])genericView(host,active)}
 catch(e){host.append(E("div","legal-empty",e.message||"Unable to load this tool."));message("Please export a backup before changing invalid data.",true)}
}
function choose(id){if(!modules.some(x=>x.id===id))id="";active=id;search="";message("");renderView();$("legalWorkspace")?.scrollIntoView({block:"start"})}
function renderCatalog(){const catalog=$("legalCatalog");catalog.replaceChildren();for(const [label,group] of [["Smart legal gadgets",modules.slice(0,6)],["Professional tools",modules.slice(6)]]){catalog.append(E("h3","",label));const grid=E("div","legal-catalog-grid");for(const m of group){const b=E("button","legal-tile");b.type="button";b.onclick=()=>choose(m.id);const label=E("div");label.append(E("strong","",m.name),E("span","",m.mr),E("small","",m.desc));b.append(label,E("span","legal-arrow","›"));grid.append(b)}catalog.append(grid)}}
function start(options){if(ctx||!$("legalWorkspace"))return;ctx=options;$("legalBack").onclick=()=>choose("");$("legalHomeShortcut").onclick=()=>{options.showTab("legalWorkspace");choose("")};renderView()}
window.AOPLegalTools={start,render:renderView};
})();
