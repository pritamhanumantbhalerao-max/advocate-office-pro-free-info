'use strict';
// Called only after office-core has initialized the authenticated workspace.
window.AOPBoard=(()=>{
 const el=(tag,cls='',text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
 const statuses=['Waiting','Completed'],mr=['प्रतीक्षेत','पूर्ण'];
 const court=x=>String(x.establishment_name||x.court_name||'').trim();
 const id=x=>String(x.cino||'').toUpperCase();
 const state=(x,d)=>x.officeBoardV1?.day===d?x.officeBoardV1:{day:d,status:'Waiting',time:x.boardPlanV1?.day===d?x.boardPlanV1.time:''};
 const can=()=>writable&&!failed&&cloud.permission==='owner';
 const legacy=s=>s==='Running'||s==='Adjourned';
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
 const following=d=>new Date(Date.parse(d+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const ready=record=>Array.isArray(record?.tasks)&&record.tasks.length>0&&record.tasks.every(t=>t?.id&&t.done===true);
 let expanded=false,filter='All',query='',venue='',day='',clockTimer,base='';
 function switchDay(d){
  expanded=false;day=d;filter='All';venue=query='';render();
  $('courtBoard').querySelector('.cbDays [aria-pressed=true]')?.focus({preventScroll:true});
 }
 function home(){
  const host=$('courtBoard');
  if(!host||!host.querySelector('.cbBody'))return;
  host.hidden=false;render();
 }
 function open(){
  navigateOffice('dashboard','',()=>{
   expanded=true;day=base=today();filter='All';venue=query='';home();
   $('courtBoard').scrollIntoView({block:'start'});
   $('courtBoard').querySelector('.cbDays button')?.focus({preventScroll:true});
  });
 }
 function render(){
  const host=$('courtBoard');if(!host||host.hidden)return;
  const now=today(),tomorrow=following(now);
  if(base!==now){expanded=false;day=base=now;filter='All';venue=query=''}
  const future=day===tomorrow,all=db.ecourtCases||[];
  const planned=all.filter(x=>x.date_next_list===tomorrow&&active(x,tomorrow));
  const rows=rowsFor(future?planned:all,day),n=rows.length;
  const prep=new Map(smartRecords('preparation').map(r=>[String(r.caseRef).toUpperCase(),ready(r)]));
  for(const r of rows)r.prepared=!!prep.get(id(r.x));
  const finished=rows.filter(r=>r.h.status==='Completed').length;
  const hero=host.querySelector('.cbBody'),top=el('div','cbFlex'),heading=el('div');
  heading.append(el('h2','','⚖ Smart Court Board'),el('small','',future?'Tomorrow’s Cases / उद्याची प्रकरणे':'Today’s Cases / आजची प्रकरणे'));
  const clock=el('strong'),date=el('div','cbDate');date.append(el('span','',caseDateFormat(day)),clock);
  const days=el('div','cbDays');
  for(const [d,label,num] of [[now,'Today / आज',all.filter(x=>active(x,now)).length],[tomorrow,'Tomorrow / उद्या',planned.length]]){
   const b=btn(label+' ('+num+')',()=>switchDay(d));b.setAttribute('aria-pressed',String(d===day));days.append(b);
  }
  top.append(heading,date);hero.replaceChildren(top,days);
  const stats=el('div','cbStats'),chips=el('div','cbChips'),list=el('div','cbList'),count=el('span');
  const panelId=future?'cbTomorrowPanel':'cbTodayPanel';
  function metric(key){
   const b=btn('',()=>{if(expanded&&filter===key)collapse();else choose(key,true)});
   b.dataset.key=key;b.setAttribute('aria-controls',panelId);
   return b;
  }
  if(future){
   stats.classList.add('cbTomorrow');
   const metrics=[['Cases','All',n],['Courts','Courts',new Set(rows.map(r=>r.key).filter(Boolean)).size],['Conflicts','Conflict',rows.filter(r=>r.clash).length],['Prepared','Prepared',rows.filter(r=>r.prepared).length]];
   for(const [label,k,num] of metrics){
    const b=metric(k);
    b.append(el('strong','',num),el('span','',label));stats.append(b);
   }
   hero.append(stats);
  }else{
  for(const [i,v] of ['All',...statuses].entries()){
   const b=metric(v);
   b.append(el('strong','',i?rows.filter(r=>r.h.status===v).length:n),el('span','',i?v:'Total'),el('small','',i?mr[i-1]:'एकूण'));stats.append(b);
  }
  const progress=el('progress');progress.max=n||1;progress.value=finished;
  const previous=rows.filter(r=>legacy(r.h.status)).length;
  hero.append(stats,progress,el('small','',finished+' / '+n+' completed · पूर्ण'));
  if(previous)hero.append(el('small','',' · '+previous+' with earlier status / जुन्या नोंदी'));
  }
  while(host.lastElementChild!==hero.parentElement)host.lastElementChild.remove();
  const collisions=rows.filter(r=>r.clash);
  if(collisions.length){
   const alert=el('div','cbAlert cbFlex');
   alert.append(el('strong','','⚠ '+collisions.length+' hearings · '+[...new Set(collisions.map(r=>r.h.time))].join(', ')+' IST · वेगवेगळी न्यायालये, एकच वेळ'),btn('View / पहा',()=>choose('Conflict',true)));host.append(alert);
  }
  const hint=el('p','cbHint','Saved dates only · Verify with court. वेळ नोंदवल्यावरच एकाच वेळेच्या सुनावण्या तपासता येतील.');
  const tools=el('div','cbTools'),search=el('input');
  search.type='search';search.placeholder='Search parties, case number, CNR / शोधा';search.setAttribute('aria-label',search.placeholder);search.value=query;
  const courts=[...new Set(rows.map(r=>court(r.x)).filter(Boolean))].sort();
  if(!courts.includes(venue))venue='';
  const select=opt(['',...courts],venue);select.options[0].text='All courts / सर्व न्यायालये';select.setAttribute('aria-label','Court');
  tools.append(search,select);
  const bar=el('div','cbFlex');count.setAttribute('role','status');bar.append(el('strong','',future?'Tomorrow’s Cases / उद्याची यादी':"Today's case list / आजची यादी"),count);
  const pdf=btn('↓ PDF',()=>exportBoard(results,day,pdf),'cbGold');
  let results=[];
  if(future&&cloud.permission==='owner')bar.append(pdf);
  const panel=el('div','cbSlide'),inner=el('div','cbSlideInner');
  panel.id=panelId;panel.setAttribute('role','region');
  panel.setAttribute('aria-label',future?'Tomorrow’s cases / उद्याची प्रकरणे':"Today's cases / आजची प्रकरणे");
  bar.append(btn('Close / बंद ×',collapse,'cbClose'));
  inner.append(bar,tools,chips,list,hint);panel.append(inner);host.append(panel);
  panel.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();collapse()}};
  function syncPanel(){
   panel.classList.toggle('cbExpanded',expanded);
   panel.toggleAttribute('inert',!expanded);
   panel.setAttribute('aria-hidden',String(!expanded));
   for(const b of stats.children)b.setAttribute('aria-expanded',String(expanded&&b.dataset.key===filter));
  }
  function collapse(){
   const previous=stats.querySelector('[aria-expanded=true]')||stats.firstElementChild;
   expanded=false;syncPanel();previous.focus({preventScroll:true});
  }
  function choose(v,reset=false){
   expanded=true;
   filter=v;if(reset){select.value=venue='';search.value=query=''}draw();
  }
  for(const v of ['All',...(future?['Prepared','Pending']:statuses),'Conflict']){
   const b=btn(v,()=>choose(v));b.dataset.key=v;chips.append(b);
  }
  function draw(){
   syncPanel();
   if(!expanded)return;
   for(const b of chips.children)b.setAttribute('aria-pressed',String(b.dataset.key===filter));
   results=rows.filter(({x,h,clash,prepared})=>(!venue||venue===court(x))&&(filter==='All'||filter==='Courts'||(filter==='Conflict'?clash:future?filter===(prepared?'Prepared':'Pending'):filter===h.status))&&norm([casePartyTitle(x),caseTitle(x),x.cino,court(x),x.purpose_name].join(' ')).includes(norm(query)));
   pdf.disabled=!results.length;count.textContent=results.length+' / '+n;
   list.replaceChildren();
   if(future&&filter==='Courts'){
    const groups=new Map();
    for(const row of results){
     if(!groups.has(row.key))groups.set(row.key,[]);
     groups.get(row.key).push(row);
    }
    for(const [key,group] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
     list.append(el('h3','cbCourtGroup',(key?court(group[0].x):'Court not recorded')+' ('+group.length+')'));
     for(const row of group)list.append(card(row,true));
    }
   }else for(const row of results)list.append(card(row,future));
   if(!results.length)list.append(el('p','cbHint',n&&!future&&!query&&!venue&&filter==='Completed'?'No completed hearings / पूर्ण झालेल्या सुनावण्या नाहीत':n&&!future&&!query&&!venue&&filter==='Waiting'?'No waiting hearings / प्रतीक्षेत सुनावण्या नाहीत':n?'No matches / नोंद सापडली नाही':future?'No saved hearings tomorrow / उद्या सुनावणी नोंदलेली नाही':'No saved hearings today / आज कोणतीही सुनावणी नोंदलेली नाही.'));
  }
  search.oninput=()=>{query=search.value;draw()};select.onchange=()=>{venue=select.value;draw()};draw();
  clearTimeout(clockTimer);
  const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',timeStyle:'medium'});
  function tick(){
   if(!clock.isConnected||host.hidden||$('dashboard').classList.contains('hidden'))return;
   if(today()!==base)return renderSmartHome();
   clock.textContent=fmt.format(new Date())+' IST';clockTimer=setTimeout(tick,1000);
  }
  tick();
 }
 function card({x,h,clash,prepared},future){
  if(future)return planCard(x,h,clash,prepared);
  const c=el('article','cbCard'),top=el('div','cbFlex'),actions=el('div','cbActions');
  top.append(el('strong','',caseTitle(x)),el('b',h.status==='Completed'?'cbTag cb2':'cbTag',h.status));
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
 function planPatch(data,x,d,time){
  if(x.date_next_list!==d||!active(x,d)||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))throw Error('Check hearing date and time.');
  return {ecourtCases:data.ecourtCases.map(c=>c===x?{...x,boardPlanV1:{day:d,time}}:c)};
 }
 function planCard(x,h,clash,prepared){
  const card=el('article','cbCard'),top=el('div','cbFlex'),row=el('div','cbFlex'),actions=el('div','cbActions');
  const owner=cloud.permission==='owner',valid=!!id(x);
  const time=btn(h.time?h.time+' IST':'Set time / वेळ',()=>{
   const d=day,{field,saveForm}=dialog(x,'Hearing time / उद्याची वेळ');
   const input=field('Time / वेळ (IST)','time',h.time);
   saveForm('Save / जतन करा',()=>planPatch(db,x,d,input.value));
  });
  time.disabled=!can()||!valid;
  const badge=btn(prepared?'✓ Prepared':'Pending',()=>section('preparation'),prepared?'cbReady':'cbPending');
  badge.title='Case Preparation / तयारीची यादी';
  badge.disabled=!owner||!valid||!window.AOPLegalTools?.showBoardSection;
  function section(key){
   if(!owner||!valid)return;
   navigateOffice('legalWorkspace',key==='docs'?'casefile':key,()=>window.AOPLegalTools.showBoardSection(x,key));
  }
  top.append(el('strong','',court(x)||'Court not recorded'),time);
  row.append(el('h3','',casePartyTitle(x)),badge);
  card.append(top,row,el('div','cbHint',[caseTitle(x),x.purpose_name].filter(Boolean).join(' · ')));
  if(clash)card.append(el('div','cbAlert','⚠ Same time · Different court'));
  if(owner&&valid){
   const docs=btn('Documents',()=>section('docs'));
   docs.disabled=!window.AOPLegalTools?.showBoardSection||!window.AOPCaseDocuments?.mount;
   const file=btn('Case File',()=>window.AOPLegalTools.openFile(x));
   file.disabled=!window.AOPLegalTools?.openFile;
   actions.append(file,docs,btn('WhatsApp Reminder',()=>share(x),'cbGreen'));
   actions.classList.add('cbLinks');card.append(actions);
  }
  return card;
 }
 async function exportBoard(rows,d,b){
  if(!rows.length||cloud.permission!=='owner'||d!==following(today()))return;
  if(navigator.userAgent.includes('AdvProDocumentNative/1')||typeof window.html2pdf!=='function'){
   window.AOPDialog.alert('Open the board in your browser to download the PDF. / PDF साठी ब्राउझर वापरा.');return;
  }
  const sheet=el('div','calendar-pdf-sheet');
  sheet.append(el('h1','','Advocate Office PRO · Smart Court Board'),el('strong','',caseDateFormat(d)+' · '+rows.length+' hearings'),el('p','','Saved dates and times (IST) · Verify with court'));
  for(const {x,h,prepared,clash} of rows){
   const item=el('div','calendar-pdf-row');
   item.append(el('strong','',[h.time||'Time not set',court(x),clash?'Time conflict':''].filter(Boolean).join(' · ')),el('div','',casePartyTitle(x)),el('div','',[caseTitle(x),x.purpose_name,prepared?'Prepared':'Pending'].filter(Boolean).join(' · ')));
   sheet.append(item);
  }
  b.disabled=true;
  try{
   await window.html2pdf().set({margin:10,filename:'Court-Board-'+d+'.pdf',html2canvas:{scale:1.5},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:['css','legacy'],avoid:'.calendar-pdf-row'}}).from(sheet).save();
  }catch{window.AOPDialog.alert('Could not create PDF. Try filtering by court.')}
  finally{b.disabled=false}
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
  const original=JSON.stringify(x),opened=day,openedBase=base;
  function saveForm(label,apply){
   const saveButton=el('button','cbMain',label);saveButton.type='submit';form.append(msg,saveButton);
   form.onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    if(!can()||today()!==openedBase||day!==opened||!db.ecourtCases.includes(x)||JSON.stringify(x)!==original||!id(x)||db.ecourtCases.filter(y=>id(y)===id(x)).length!==1){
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
  const selected=day,at=base;const {dlg,form,field}=dialog(x,'WhatsApp preview');
  const h=state(x,day),index=statuses.indexOf(h.status);
  const text=field('Review before sharing / पाठवण्यापूर्वी तपासा','textarea',
   day!==base?['नमस्कार,',caseTitle(x),court(x),'उद्याची सुनावणी · '+caseDateFormat(day),h.time?h.time+' IST':'','कृपया न्यायालयाकडून वेळ व तारीख तपासा.',db.settings.name].filter(Boolean).join('\n'):['नमस्कार,',caseTitle(x),court(x),'आजची स्थिती · '+(mr[index]||({Running:'सुरू',Adjourned:'तहकूब'})[h.status]||h.status),x.date_next_list>day?'पुढील तारीख · '+caseDateFormat(x.date_next_list):'पुढील तारीख अद्याप नोंदलेली नाही.',db.settings.name].filter(Boolean).join('\n'));
  text.rows=7;form.onsubmit=e=>e.preventDefault();
  form.append(btn('Open WhatsApp / संपर्क निवडा',()=>{if(today()!==at||day!==selected){dlg.close();return}if(text.value.trim())location.assign('https://wa.me/?text='+encodeURIComponent(text.value.trim()))},'cbGreen'));dlg.showModal();
 }
 function workspace(data){
  const w=data.legalWorkspaceV1===undefined?{}:data.legalWorkspaceV1;
  if(!w||typeof w!=='object'||Array.isArray(w))throw Error('Check legal workspace data.');
  return w;
 }
 function hearingPatch(data,x,d,input){
  const {status,time,room,attendance,proceedings,next,stage}=input;
  const unchanged=legacy(status)&&state(x,d).status===status;
  if((!statuses.includes(status)&&!unchanged)||!active(x,d)||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))throw Error('Check time or status.');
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
  if(legacy(h.status)){
   const keep=new Option('Keep saved status / पूर्वीची स्थिती ठेवा','',true,true);
   keep.disabled=true;status.add(keep,0);status.selectedIndex=0;
  }
  const time=field('Time / वेळ (IST)','time',h.time),room=field('Court room / कोर्ट क्रमांक','text',h.room||x.court_no||'');
  const notes=field('Roznama / आजचे कामकाज','textarea',existing?.proceedings);
  const next=field('Next hearing / पुढील तारीख','date',x.date_next_list>d?x.date_next_list:'');
  next.min=new Date(Date.parse(d)+86400000).toISOString().slice(0,10);
  const stage=field('Next stage / पुढील टप्पा','text',x.purpose_name||'');
  form.append(el('small','','Blank date keeps the saved date. Verify with court. रिकामी ठेवल्यास जुनी तारीख कायम राहील.'));
  saveForm('Save Update / जतन करा',()=>{
   if(existing!==smartRecords('roz').find(r=>r.id===h.rozId&&r.caseRef===id(x)))throw Error('Reopen the hearing.');
   if(x.date_next_list>d&&!next.value)throw Error('Keep or replace the saved next date.');
   return hearingPatch(db,x,d,{status:status.value||h.status,time:time.value,attendance:attendance.value,room:room.value.trim(),proceedings:notes.value.trim(),next:next.value,stage:stage.value.trim()});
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
 return {open,render,home,count:(cases,d)=>cases.filter(x=>active(x,d)).length};
})();
