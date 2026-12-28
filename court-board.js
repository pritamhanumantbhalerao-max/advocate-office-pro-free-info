'use strict';
// Called only after office-core has initialized the authenticated workspace.
window.AOPBoard=(()=>{
 const el=(tag,cls='',text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
 const statuses=['Waiting','Running','Completed','Adjourned'],mr=['प्रतीक्षेत','सुरू','पूर्ण','तहकूब'];
 const court=x=>String(x.establishment_name||x.court_name||'').trim();
 const id=x=>String(x.cino||'').toUpperCase();
 const state=(x,d)=>x.officeBoardV1?.day===d?x.officeBoardV1:{day:d,status:'Waiting'};
 const can=()=>writable&&!failed&&cloud.permission==='owner';
 const done=s=>s==='Completed'||s==='Adjourned';
 const stamp=()=>new Date().toISOString();
 const opt=(values,selected)=>{const s=el('select');for(const v of values)s.add(new Option(v,v));if(values.includes(selected))s.value=selected;return s};
 const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
 const active=(x,d)=>!caseDisposed(x)&&! /^(disposed|decided|closed|d)$/i.test(String(x.case_status||'').trim())&&(x.date_next_list===d||x.officeBoardV1?.day===d);
 function rowsFor(cases,d){
  const slots=new Map();
  const rows=cases.filter(x=>active(x,d)).map(x=>{
   const h=state(x,d),key=norm(court(x));
   if(key&&h.time&&!done(h.status)){
    if(!slots.has(h.time))slots.set(h.time,new Set());
    slots.get(h.time).add(key);
   }
   return {x,h,key};
  });
  for(const r of rows)r.clash=!!r.key&&!done(r.h.status)&&slots.get(r.h.time)?.size>1;
  return rows.sort((a,b)=>(a.h.time||'99').localeCompare(b.h.time||'99')||a.key.localeCompare(b.key));
 }
 let filter='All',query='',venue='',day='',clockTimer,ui;
 function open(){
  navigateOffice('caseList','',()=>{
   filter='All';venue=query='';window.AOPPremium.openBoard();
   $('courtBoardTab').scrollIntoView({block:'center'});
  });
 }
 function render(){
  const host=$('courtBoard');if(!host||host.hidden)return;
  if(day!==today()){day=today();filter='All';venue=query=''}
  const rows=rowsFor(db.ecourtCases,day),n=rows.length;
  const finished=rows.filter(r=>done(r.h.status)).length;
  const hero=el('div','cbHero'),top=el('div','cbFlex'),heading=el('div');
  heading.append(el('h2','','⚖ Smart Court Board'),el('small','','Today’s Cases / आजची प्रकरणे'));
  const clock=el('strong'),date=el('div','cbDate');date.append(el('span','',caseDateFormat(day)),clock);
  top.append(heading,date);hero.append(top);
  const stats=el('div','cbStats'),chips=el('div','cbChips'),list=el('div','cbList'),count=el('span');
  for(const [i,v] of ['All',...statuses].entries()){
   const b=btn('',()=>choose(v,true));
   b.append(el('strong','',i?rows.filter(r=>r.h.status===v).length:n),el('span','',i?v:'Total'),el('small','',i?mr[i-1]:'एकूण'));stats.append(b);
  }
  const progress=el('progress');progress.max=n||1;progress.value=finished;
  hero.append(stats,progress,el('small','',finished+' / '+n+' completed or adjourned · पूर्ण किंवा तहकूब'));
  host.replaceChildren(hero);
  const collisions=rows.filter(r=>r.clash);
  if(collisions.length){
   const alert=el('div','cbAlert cbFlex');
   alert.append(el('strong','','⚠ '+collisions.length+' hearings at overlapping times · वेगवेगळी न्यायालये, एकच वेळ'),btn('View / पहा',()=>choose('Conflict',true)));host.append(alert);
  }
  host.append(el('p','cbHint','Saved dates only · Verify with court. वेळ Hearing Update मध्ये नोंदवा. वेळ नसल्यास संघर्ष तपासता येत नाही.'));
  const tools=el('div','cbTools'),search=el('input');
  search.type='search';search.placeholder='Search parties, case number, CNR / शोधा';search.setAttribute('aria-label',search.placeholder);search.value=query;
  const courts=[...new Set(rows.map(r=>court(r.x)).filter(Boolean))].sort();
  if(!courts.includes(venue))venue='';
  const select=opt(['',...courts],venue);select.options[0].text='All courts / सर्व न्यायालये';select.setAttribute('aria-label','Court');
  tools.append(search,select);
  const bar=el('div','cbFlex');count.setAttribute('role','status');bar.append(el('strong','',"Today's case list / आजची यादी"),count);
  host.append(tools,chips,bar,list);
  function choose(v,reset=false){filter=v;if(reset){select.value=venue='';search.value=query=''}draw()}
  for(const v of ['All',...statuses,'Conflict'])chips.append(btn(v,()=>choose(v)));
  function draw(){
   for(const b of chips.children)b.setAttribute('aria-pressed',String(b.textContent===filter));
   const results=rows.filter(({x,h,clash})=>(!venue||venue===court(x))&&(filter==='All'||(filter==='Conflict'?clash:filter===h.status))&&norm([casePartyTitle(x),caseTitle(x),x.cino,court(x),x.purpose_name].join(' ')).includes(norm(query)));
   count.textContent=results.length+' / '+n;
   list.replaceChildren();
   for(const row of results)list.append(card(row));
   if(!results.length)list.append(el('p','cbHint',n?'No matches / नोंद सापडली नाही':'No saved hearings today / आज कोणतीही सुनावणी नोंदलेली नाही.'));
  }
  search.oninput=()=>{query=search.value;draw()};select.onchange=()=>{venue=select.value;draw()};draw();
  clearTimeout(clockTimer);
  const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',timeStyle:'medium'});
  function tick(){
   if(!clock.isConnected||host.hidden||$('caseList').classList.contains('hidden'))return;
   if(today()!==day)return render();
   clock.textContent=fmt.format(new Date())+' IST';clockTimer=setTimeout(tick,1000);
  }
  tick();
 }
 function card({x,h,clash}){
  const c=el('article','cbCard'),top=el('div','cbFlex'),actions=el('div','cbActions');
  top.append(el('strong','',caseTitle(x)),el('b','cbTag cb'+statuses.indexOf(h.status),h.status));
  c.append(top,el('h3','',casePartyTitle(x)),el('div','cbHint',(court(x)||'Court not recorded')+' · '+(h.room||x.court_no||'')+' · '+(representedRoles.find(a=>a[0]===representedRole(x))?.[1]||'')));
  c.append(el('div','cbMeta','◷ '+(h.time||'Time not set')+'   ·   '+(h.stage||x.purpose_name||'Stage not set')));
  if(clash)c.append(el('div','cbAlert','⚠ Same time · Different court'));
  const note=smartRecords('roz').find(r=>r.id===h.rozId&&r.caseRef===id(x));
  if(h.attendance||note||x.date_next_list!==day)c.append(el('p','cbHint',[h.attendance,note?.proceedings,x.date_next_list!==day?'Next · '+caseDateFormat(x.date_next_list):''].filter(Boolean).join(' · ')));
  const update=btn('Hearing Update / सुनावणी',()=>edit(x),'cbMain');
  update.disabled=!can()||!id(x);
  actions.append(update,btn('Case File / केस फाईल',()=>cloud.permission==='owner'&&id(x)&&window.AOPLegalTools?.openFile?window.AOPLegalTools.openFile(x):editLocalCase(x),'cbGold'));
  if(cloud.permission==='owner'){
   const finance=btn('₹ Fee / Expense',()=>transaction(x));finance.disabled=!can()||!id(x);
   actions.append(btn('WhatsApp Update',()=>share(x),'cbGreen'),finance);
  }
  c.append(actions);return c;
 }
 function dialog(x,title){
  const dlg=el('dialog','cbDialog'),form=el('form'),head=el('div','case-editor-head cbFlex'),msg=el('div','cbError');
  let busy=false;
  const close=btn('Close / बंद',()=>dlg.close());head.append(el('strong','',title),close);
  dlg.setAttribute('aria-label',title);msg.setAttribute('role','alert');
  form.append(head,el('strong','',casePartyTitle(x)),el('small','',caseTitle(x)+' · '+court(x)));
  dlg.append(form);document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.oncancel=e=>{if(busy)e.preventDefault()};
  function field(label,type,value=''){
   const l=el('label','',label),input=Array.isArray(type)?opt(type,value):el(type==='textarea'?'textarea':'input');
   if(!Array.isArray(type)){if(type!=='textarea')input.type=type;input.value=value;input.maxLength=type==='textarea'?4000:150}
   l.append(input);form.append(l);return input;
  }
  const original=JSON.stringify(x),opened=day;
  function saveForm(label,apply){
   const saveButton=el('button','cbMain',label);saveButton.type='submit';form.append(msg,saveButton);
   form.onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    if(!can()||today()!==opened||!db.ecourtCases.includes(x)||JSON.stringify(x)!==original||!id(x)||db.ecourtCases.filter(y=>id(y)===id(x)).length!==1){
     msg.textContent='Check access, date or case changes. Reopen this board.';return;
    }
    busy=true;close.disabled=saveButton.disabled=true;
    try{
     const patch=apply();
     if(JSON.stringify({...db,...patch}).length>1900000)throw Error('Office storage limit reached. Export Backup.');
     Object.assign(db,patch);save();await queue;
     if(failed){msg.textContent='Cloud save failed. Export Backup before reloading.';return}
     dlg.close();render();renderCaseList();renderDashboard();window.AOPDialog.toast('Saved / नोंद जतन झाली');
    }catch(err){msg.textContent=err.message||'Check details and try again.'}
    finally{busy=false;close.disabled=false;saveButton.disabled=failed}
   };
   dlg.showModal();
  }
  return {dlg,form,field,saveForm};
 }
 function share(x){
  const {dlg,form,field}=dialog(x,'WhatsApp preview');
  const h=state(x,day),index=statuses.indexOf(h.status);
  const text=field('Review before sharing / पाठवण्यापूर्वी तपासा','textarea',
   ['नमस्कार,',caseTitle(x),court(x),'आजची स्थिती · '+(mr[index]||h.status),x.date_next_list>day?'पुढील तारीख · '+caseDateFormat(x.date_next_list):'पुढील तारीख अद्याप नोंदलेली नाही.',db.settings.name].filter(Boolean).join('\n'));
  text.rows=7;form.onsubmit=e=>e.preventDefault();
  form.append(btn('Open WhatsApp / संपर्क निवडा',()=>{if(text.value.trim())location.assign('https://wa.me/?text='+encodeURIComponent(text.value.trim()))},'cbGreen'));dlg.showModal();
 }
 function workspace(data){
  const w=data.legalWorkspaceV1===undefined?{}:data.legalWorkspaceV1;
  if(!w||typeof w!=='object'||Array.isArray(w))throw Error('Check legal workspace data.');
  return w;
 }
 function hearingPatch(data,x,d,input){
  const {status,time,room,attendance,proceedings,next,stage}=input;
  if(!statuses.includes(status)||!active(x,d)||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))throw Error('Check time or status.');
  if(next&&(!caseValidDay(next)||next<=d))throw Error('Next hearing must be after today.');
  const w=workspace(data),prev=state(x,d),at=stamp(),ref=id(x);
  const event={day:d,status,time,room,attendance,stage:prev.stage||x.purpose_name||'',updatedAt:at};
  const patch={};
  if(proceedings||prev.rozId){
   const list=w.roz===undefined?[]:w.roz;
   if(!Array.isArray(list)||list.some(r=>!r||typeof r.id!=='string'))throw Error('Check Roznama records.');
   const old=prev.rozId?list.find(r=>r.id===prev.rozId):null;
   if(prev.rozId&&(!old||old.caseRef!==ref||old.date!==d))throw Error('Roznama changed. Check the case file.');
   if(!proceedings)throw Error('Edit existing notes in the Roznama register.');
   if(!old&&list.length>=250)throw Error('Roznama register limit reached.');
   event.rozId=old?.id||crypto.randomUUID();
   const row={title:caseTitle(x)+' · '+d,...old,id:event.rozId,caseRef:ref,date:d,proceedings,next,updatedAt:at};
   const log=Array.isArray(w.p3Changes)?w.p3Changes.slice(-99):[];
   patch.legalWorkspaceV1={...w,roz:old?list.map(r=>r===old?row:r):[row,...list],p3Changes:[...log,{key:'roz',id:row.id,at,action:old?'edit':'add'}]};
  }
  const updated={...x,officeBoardV1:event};
  if(next)updated.date_next_list=next;
  if(stage)updated.purpose_name=stage;
  if(updated.date_next_list!==x.date_next_list||updated.purpose_name!==x.purpose_name)delete updated.verifiedAt;
  const changes=[['Status',prev.status,status],['Attendance',prev.attendance,attendance],['Time',prev.time,time],['Court room',prev.room,room],['Hearing date',x.date_next_list,updated.date_next_list],['Stage',x.purpose_name,updated.purpose_name]].filter(([,a,b])=>a!==b).map(([label,before,after])=>({label,before:before||'',after:after||''}));
  if(!changes.length)changes.push({label:'Court Board',before:'',after:status+' · '+d});
  updated.officeTimelineV1=[...(Array.isArray(x.officeTimelineV1)?x.officeTimelineV1.slice(-29):[]),{at,kind:'Updated',changes}];
  patch.ecourtCases=data.ecourtCases.map(c=>c===x?updated:c);return patch;
 }
 function edit(x){
  const h=state(x,day),d=day,existing=smartRecords('roz').find(r=>r.id===h.rozId&&r.caseRef===id(x));
  const {form,field,saveForm}=dialog(x,'Hearing Update / सुनावणी नोंद');
  const status=field('Status / स्थिती',statuses,h.status),attendance=field('Attendance / हजेरी',['Not recorded','Present','Absent','Exemption'],h.attendance);
  const time=field('Time / वेळ (IST)','time',h.time),room=field('Court room / कोर्ट क्रमांक','text',h.room||x.court_no||'');
  const notes=field('Roznama / आजचे कामकाज','textarea',existing?.proceedings);
  const next=field('Next hearing / पुढील तारीख','date',x.date_next_list>d?x.date_next_list:'');
  next.min=new Date(Date.parse(d)+86400000).toISOString().slice(0,10);
  const stage=field('Next stage / पुढील टप्पा','text',x.purpose_name||'');
  form.append(el('small','','Blank date keeps the saved date. Verify with court. रिकामी ठेवल्यास जुनी तारीख कायम राहील.'));
  saveForm('Save Update / जतन करा',()=>{
   if(existing!==smartRecords('roz').find(r=>r.id===h.rozId&&r.caseRef===id(x)))throw Error('Reopen the hearing.');
   if(x.date_next_list>d&&!next.value)throw Error('Keep or replace the saved next date.');
   return hearingPatch(db,x,d,{status:status.value,time:time.value,attendance:attendance.value,room:room.value.trim(),proceedings:notes.value.trim(),next:next.value,stage:stage.value.trim()});
  });
 }
 function moneyPatch(data,x,d,kind,amount,account,note){
  if(!['Cash','Bank','UPI'].includes(account)||!['Fee received','Direct expense'].includes(kind)||!Number.isSafeInteger(Math.round(amount*100))||Math.round(amount*100)/100!==amount||amount<=0)throw Error('Enter a positive amount, maximum two decimals.');
  const ref=id(x),w=workspace(data),expense=kind==='Direct expense',key=expense?'officeExpenses':'dailyReceipts';
  const entry={date:d,amount,account,description:[caseTitle(x),note].filter(Boolean).join(' · '),category:expense?'Other':'Professional fees',courtBoardRef:ref};
  if(data[key].some(r=>r.courtBoardRef===ref&&r.date===d&&Number(r.amount)===amount&&r.account===account&&r.description===entry.description))throw Error('Matching entry exists. Check Wallet or add a distinct note.');
  const patch={[key]:[...data[key],entry]};
  if(expense){
   const links=w.financeLinks===undefined?[]:w.financeLinks;
   if(!Array.isArray(links)||links.some(l=>!l||!Array.isArray(l.items))||links.filter(l=>l.id===ref).length>1)throw Error('Check case links.');
   const link=links.find(l=>l.id===ref);
   if(!link&&links.length>=250)throw Error('Case link limit reached.');
   entry.p3ExpenseId=crypto.randomUUID();
   patch.legalWorkspaceV1={...w,financeLinks:[...links.filter(l=>l!==link),{...link,id:ref,items:[...(link?.items||[]),'expense:'+entry.p3ExpenseId]}]};
  }
  return patch;
 }
 function transaction(x){
  const {dlg,form,field,saveForm}=dialog(x,'Fee / Expense · जमा खर्च');
  form.append(el('small','','Direct Wallet entry only. For an existing invoice, record payment in Invoices instead. बिलाची रक्कम पुन्हा नोंदवू नका.'));
  form.append(btn('Open Invoices / फी बिले',()=>{dlg.close();showTab('invoices')}));
  const kind=field('Entry / नोंद',['Fee received','Direct expense']),amount=field('Amount / रक्कम ₹','number'),account=field('Mode / माध्यम',['Cash','Bank','UPI']),note=field('Note / तपशील','text');
  amount.min='0.01';amount.step='0.01';amount.required=true;
  form.append(el('small','','Updates Wallet and automatic case totals. Manual case figures stay unchanged.'));
  saveForm('Save to Wallet / जतन करा',()=>moneyPatch(db,x,day,kind.value,Number(amount.value),account.value,note.value.trim()));
 }
 return {open,render,count:(cases,d)=>cases.filter(x=>active(x,d)).length};
})();
