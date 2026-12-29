
const $=id=>document.getElementById(id), money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
let db=normalizedBackup(cloud.data); db.settings??={}; db.invoices??=[]; db.clients??=[]; const writable=cloud.canWrite;
let editingInvoiceId=null,invoiceClientPicker=null;
let queue=Promise.resolve(), failed=false; const save=()=>{if(!writable){window.AOPDialog.alert('Read-only workspace. Ask the office owner.');return;}const data=JSON.parse(JSON.stringify(db)); smartPending++;smartSync();queue=queue.then(async()=>{if(failed)return;const j=await window.saveOfficeState(data,cloud.revision);cloud.revision=j.revision;smartSaved=true;}).catch(e=>{failed=true;window.AOPDialog.alert('Cloud save failed: '+e.message+' — download Backup before reloading.');}).finally(()=>{smartPending=Math.max(0,smartPending-1);smartSync()});};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function nextNo(){let y=new Date().getFullYear();let max=Math.max(Number(db.invoiceSeq?.[y])||0,...db.invoices.map(i=>{let m=String(i.number).match(new RegExp('^AO/'+y+'/(\\d+)$'));return m?Number(m[1]):0}));return 'AO/'+y+'/'+String(max+1).padStart(4,'0')}
// App-style same-document navigation: no reload, no case/client details in history.
const navSession=Date.now().toString(36)+Math.random().toString(36).slice(2);
const tabLabels={dashboard:'Home',newInvoice:'New invoice',invoices:'Invoices',clients:'Clients',caseList:'My cases',wallet:'Wallet',officeTools:'Office tools',legalWorkspace:'Legal workspace',settings:'Settings',staffManagement:'Staff Management',documentStudio:'Document Studio',invoicePreview:'Invoice preview'};
let navRoute={navSession,page:'dashboard',tool:'',depth:0},navPending=false,routeDecisionPending=false;
const navScroll=new Map();
function closeMobileMenu(){if($('mobileMenu'))$('mobileMenu').hidden=true;$('mobileMore')?.setAttribute('aria-expanded','false')}
function localBack(){
 if(window.AOPDialog.dismissTop())return true;
 if(window.AOPStaff?.dismissEditor?.())return true;
 if($('v6Account')?.open){$('v6Account').open=false;return true}if(document.body.classList.contains('v6-immersive')){v6TogglePreview();return true}
 const dlg=document.querySelector('dialog[open]');
 if(dlg){const close=dlg.querySelector('.case-editor-head button');if(close&&!close.disabled)close.click();else if(!close)dlg.close();return true}
 const cash=$('cashEditOverlay');if(cash&&!cash.hidden){$('cashEditCancel')?.click();return true}
 if($('reminderEditor')){$('reminderCancel')?.click();return true}
 if($('mobileMenu')&&!$('mobileMenu').hidden){closeMobileMenu();return true}
 if(navRoute.page==='legalWorkspace'&&window.AOPLegalTools?.dismissEditor?.())return true;
 return false;
}
function canChangeRoute(){return navRoute.page!=='legalWorkspace'||!window.AOPLegalTools?.canLeave||window.AOPLegalTools.canLeave()}
function renderRoute(route,scroll=0){
 const id=route.page;if(!tabLabels[id]||!$(id))return;if(id!=='invoicePreview')document.body.classList.remove('v6-immersive');if(id!=='newInvoice')invoiceClientPicker?.close();if($('v6Account'))$('v6Account').open=false;
 closeMobileMenu();document.querySelectorAll('.page').forEach(p=>p.classList.toggle('hidden',p.id!==id));
 document.querySelectorAll('.tab').forEach(b=>{const yes=b.dataset.tab===id;b.classList.toggle('active',yes||(id==='legalWorkspace'&&!!$('homeLegalGrid')&&b.dataset.tab==='dashboard'));if(yes)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 const more=$('mobileMore');if(more)more.classList.toggle('active',id!=='legalWorkspace'&&id!=='newInvoice'&&!document.querySelector('.mobile-link[data-tab="'+id+'"]'));$('v6MobileCreate')?.classList.toggle('active',id==='newInvoice');
 if(id==='dashboard')renderDashboard();if(id==='invoices')renderInvoices();if(id==='clients')renderClients();if(id==='caseList')renderCaseList();if(id==='officeTools')renderPro();if(id==='wallet')cashRender();if(id==='staffManagement')window.AOPStaff?.render();if(id==='documentStudio')window.AOPDocumentStudio?.render();
 if(id==='legalWorkspace'){if(window.AOPLegalTools?.setTool)window.AOPLegalTools.setTool(route.tool);else window.AOPLegalTools?.render()}
 const bar=$('officeNavBar');if(bar){bar.hidden=id==='dashboard';$('officeNavLabel').textContent=route.tool&&id==='legalWorkspace'?($('legalSelected')?.textContent||'Legal tool'):tabLabels[id];}
 window.scrollTo(0,scroll);
}
function navigateOffice(id,tool='',after=null){
 if(!tabLabels[id]||!$(id)||navPending||routeDecisionPending)return;
 if(id!=='legalWorkspace'||!window.AOPLegalTools?.hasTool?.(tool))tool='';
 if(id==='legalWorkspace'&&!tool&&$('homeLegalGrid'))id='dashboard';
 if(navRoute.page===id&&navRoute.tool===tool){closeMobileMenu();if(typeof after==='function')after();return}

 const from=navRoute;
 const commit=()=>{if(navRoute!==from)return;navScroll.set(navRoute.depth,window.scrollY||0);
 const next={navSession,page:id,tool,depth:navRoute.depth+1};
 for(const key of navScroll.keys())if(key>=next.depth)navScroll.delete(key);
 try{history.pushState(next,'',location.href)}catch(e){console.warn('Navigation history unavailable',e)}
 navRoute=next;renderRoute(next);if(typeof after==='function')after();};
 const decision=canChangeRoute();if(decision&&typeof decision.then==='function'){routeDecisionPending=true;decision.then(yes=>{routeDecisionPending=false;if(yes)commit()}).catch(()=>{routeDecisionPending=false});return}if(decision)commit();
}
function showTab(id){navigateOffice(id)}
function officeBack(){
 if(window.AOPDialog.dismissTop())return true;
 if(navPending||routeDecisionPending)return true;
 if(localBack())return true;
 if(navRoute.depth>0&&history.state?.navSession===navSession){navPending=true;history.back();setTimeout(()=>{navPending=false},500);return true}
 if(navRoute.page!=='dashboard'){navigateOffice(navRoute.tool&&!$('homeLegalGrid')?'legalWorkspace':'dashboard');return true}
 return false;
}
function initOfficeNavigation(){
 try{history.scrollRestoration='manual';history.replaceState(navRoute,'',location.href)}catch{}
 window.aopOfficeBack=officeBack;
 window.addEventListener('popstate',e=>{
  navPending=false;const next=e.state;
  if(!next||next.navSession!==navSession||!tabLabels[next.page])return;
  if(localBack()){try{history.pushState(navRoute,'',location.href)}catch{}return}

  const from=navRoute,restore=()=>{try{history.pushState(navRoute,'',location.href)}catch{}};
  const go=()=>{if(navRoute!==from)return;navScroll.set(navRoute.depth,window.scrollY||0);navRoute=next;renderRoute(next,navScroll.get(next.depth)||0);};
  const decision=canChangeRoute();if(decision&&typeof decision.then==='function'){routeDecisionPending=true;decision.then(yes=>{routeDecisionPending=false;if(yes)go();else restore()}).catch(()=>{routeDecisionPending=false;restore()});return}
  if(decision)go();else restore();
 });
 $('officeBack')?.addEventListener('click',()=>officeBack());
 $('officeHome')?.addEventListener('click',()=>showTab('dashboard'));
}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('mobileMore').onclick=()=>{let m=$('mobileMenu');m.hidden=!m.hidden;$('mobileMore').setAttribute('aria-expanded',String(!m.hidden))};
function addItem(desc='',qty=1,rate=0){let tr=document.createElement('tr');tr.innerHTML=`<td><input class="desc" placeholder="उदा. Court Appearance Fees" value="${esc(desc)}"></td><td><input class="qty" type="number" min="0" step="0.01" value="${Number(qty)||0}" style="width:75px"></td><td><input class="rate" type="number" min="0" step="0.01" value="${Number(rate)||0}" style="width:110px"></td><td class="amt">₹0.00</td><td><button class="btn danger remove" type="button">×</button></td>`;tr.querySelectorAll('input').forEach(i=>i.oninput=calc);tr.querySelector('.remove').onclick=()=>{tr.remove();calc()};$('itemRows').appendChild(tr);calc()}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function values(){let items=[...$('itemRows').rows].map(r=>({description:r.querySelector('.desc').value,qty:+r.querySelector('.qty').value||0,rate:+r.querySelector('.rate').value||0,amount:(+r.querySelector('.qty').value||0)*(+r.querySelector('.rate').value||0)})).filter(x=>x.description||x.amount);let subtotal=items.reduce((a,x)=>a+x.amount,0),discount=Math.max(0,+$('discount').value||0),total=Math.max(0,subtotal-discount),received=Math.min(total,Math.max(0,+$('received').value||0));return {items,subtotal,discount,total,received,due:total-received}}
function calc(){let v=values();[...$('itemRows').rows].forEach((r,i)=>r.querySelector('.amt').textContent=money(v.items[i]?.amount||0));$('subtotal').textContent=money(v.subtotal);$('discountView').textContent=money(v.discount);$('grandTotal').textContent=money(v.total);$('receivedView').textContent=money(v.received);$('balance').textContent=money(v.due);$('status').value=v.due===0?'Paid':v.received>0?'Partial':'Unpaid'}
function resetForm(){ invoiceClientPicker?.reset();editingInvoiceId=null;$('formTitle').textContent='नवीन फी बिल / Create Fee Invoice';aopUiLabel($('formTitle'),'नवीन फी बिल / Create Fee Invoice');$('saveInvoice').textContent='Save Invoice';aopUiLabel($('saveInvoice'),'Save Invoice');$('cancelEdit').style.display='none';$('invNo').value=nextNo();$('invDate').value=today();$('dueDate').value=today();$('clientName').value='';$('clientPhone').value='';$('feeMessageConsent').checked=false;$('caseNo').value='';$('court').value='';$('status').value='Unpaid';$('paymentMode').value='Cash';$('discount').value=0;$('received').value=0;$('notes').value='';$('itemRows').innerHTML='';addItem('Consultation Fees',1,0);addItem('Court Appearance Fees',1,0)}
$('addItem').onclick=()=>addItem();$('discount').oninput=calc;$('received').oninput=calc;$('resetInvoice').onclick=resetForm;
$('clientPhone').addEventListener('input',()=>{$('feeMessageConsent').checked=false});$('clientName').addEventListener('input',()=>{$('feeMessageConsent').checked=false});function invoiceApplyClient(c){$('clientPhone').value=c.phone||'';$('feeMessageConsent').checked=false;$('caseNo').value=c.caseNo||'';$('court').value=c.court||''}
if(window.AOPInvoiceClientPicker){invoiceClientPicker=window.AOPInvoiceClientPicker.mount({input:$('clientName'),list:$('invoiceClientSuggestions'),status:$('invoiceClientSuggestionStatus'),getClients:()=>db.clients||[],onSelect:invoiceApplyClient,onTyped:c=>{for(const [id,key] of [['clientPhone','phone'],['caseNo','caseNo'],['court','court']])if($(id).value===String(c[key]||''))$(id).value='';$('feeMessageConsent').checked=false}});}
else $('clientName').addEventListener('change',()=>{const matches=db.clients.filter(c=>String(c.name||'').trim().toLowerCase()===$('clientName').value.trim().toLowerCase());if(matches.length===1)invoiceApplyClient(matches[0])});
$('saveInvoice').onclick=async()=>{if(!writable||failed||feePaymentBusy)return;let client=$('clientName').value.trim(),v=values();if(!client){window.AOPDialog.alert('कृपया Client Name भरा.');return}if(!v.items.length){window.AOPDialog.alert('किमान एक Fee Item भरा.');return}if(v.discount>v.subtotal){window.AOPDialog.alert('Discount हा Subtotal पेक्षा जास्त असू शकत नाही.');return}let existing=editingInvoiceId?db.invoices.find(i=>i.id===editingInvoiceId):null;const oldReceived=Number(existing?.received)||0,oldConsent=existing?.feeMessageConsent;let inv={id:existing?existing.id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())),number:$('invNo').value,date:$('invDate').value,dueDate:$('dueDate').value,client,phone:$('clientPhone').value,caseNo:$('caseNo').value,court:$('court').value,status:$('status').value,paymentMode:$('paymentMode').value,notes:$('notes').value,...v};inv.feeMessageConsent=feeConsentFor(inv,oldConsent,$('feeMessageConsent').checked);if(existing){Object.assign(existing,inv);inv=existing}else{inv.number=nextNo();let [_,year,seq]=inv.number.split("/");(db.invoiceSeq??={})[year]=Number(seq);db.invoices.unshift(inv)}if(!db.clients.some(c=>c.name.toLowerCase()===client.toLowerCase()))db.clients.push({name:client,phone:inv.phone,caseNo:inv.caseNo,court:inv.court,notes:''});const event=feeReceiptEvent(inv,oldReceived);if(!event&&feeRound(inv.received)!==feeRound(oldReceived))delete inv.lastPaymentReceipt;feePaymentBusy=true;$('saveInvoice').disabled=true;try{save();await queue;if(failed)return;renderDashboard();renderInvoices();preview(inv);resetForm();if(event&&feeMode()!=='off')await feeAfterPayment(inv.id,event);else window.AOPDialog.toast(existing?'Invoice updated successfully.':'Invoice saved successfully.');}finally{feePaymentBusy=false;$('saveInvoice').disabled=false}};

/* Fee confirmations: payment delta, explicit client consent, saved-before-send, and manual fallback. */
const feeModes=new Set(['off','manual','whatsapp','sms','both']);
let feePaymentBusy=false,feeProviderChecked=false;
const feeMode=()=>feeModes.has(db.settings?.feeReceiptMode)?db.settings.feeReceiptMode:'manual';
function feePhone(input){let s=String(input||'').trim();if(!/^\+?[\d\s().-]+$/.test(s))return '';s=s.replace(/\D/g,'');if(s.length===10)s='91'+s;if(s.startsWith('00'))s=s.slice(2);return /^91[6-9]\d{9}$/.test(s)?s:''}
function feeRound(v){return Math.round(Number(v)*100)/100}
function feeConsentFor(inv,oldConsent,chosen){const phone=feePhone(inv.phone);if(!chosen||!phone)return null;return oldConsent?.phone===phone&&Number.isFinite(Date.parse(oldConsent.at))?oldConsent:{phone,at:new Date().toISOString()}}
function feeValidConsent(inv){return !!feePhone(inv.phone)&&inv.feeMessageConsent?.phone===feePhone(inv.phone)&&Number.isFinite(Date.parse(inv.feeMessageConsent.at))}
function feeReceiptEvent(inv,previous){
 const received=feeRound(inv.received),due=feeRound(inv.due),amount=feeRound(received-feeRound(previous||0));
 if(![received,due,amount].every(Number.isFinite)||amount<=0||received<amount||due<0)return null;
 const event={id:crypto.randomUUID(),at:new Date().toISOString(),amount,received,due};
 inv.lastPaymentReceipt=event;return event;
}
function feeReceiptText(inv,event){
 const r=event&&Number.isFinite(event.amount)&&event.amount>0?event:null;
 const clean=v=>String(v||'').replace(/[\r\n*_~`]/g,' ').trim();
 const date=r?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}).format(new Date(r.at)):today();
 return ['FEE PAYMENT CONFIRMATION / फी जमा पावती','', 'Dear '+clean(inv.client)+',','आपली वकील फी जमा झाली आहे.','Invoice: '+clean(inv.number),'Date: '+date,...(r?['Payment received: '+money(r.amount)]:[]),'Total received: '+money(r?r.received:inv.received),'Balance: '+money(r?r.due:inv.due),'','Thank you,',clean(db.settings?.name||'Advocate Office')].join('\n');
}
async function feeReceiptApi(body){
 const {data,error}=await window.officeSupabase.auth.getSession();
 if(error||!data.session||data.session.user.id!==cloud.userId)throw Error('Sign in to your office again.');
 const r=await fetch('https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/fee-payment-receipt',{method:'POST',headers:{'Content-Type':'application/json',apikey:'sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body),cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)});
 const out=await r.json().catch(()=>({}));if(!r.ok)throw Error('Messaging unavailable.');return out;
}
async function feeCheckProviders(){
 const state=$('feeProviderStatus');if(!state||feeProviderChecked)return;
 try{const r=await feeReceiptApi({action:'status'});feeProviderChecked=true;
 state.textContent='WhatsApp API: '+(r.ready?.whatsapp===true?'Configured':'Not connected')+' · SMS Gateway: '+(r.ready?.sms===true?'Configured':'Not connected')+'.';
 }catch{state.textContent='Unable to check providers. Manual receipt sharing remains available.'}
}
function feeLoadSettings(){const mode=$('feeReceiptMode');if(mode){mode.value=feeMode();mode.disabled=!writable;$('feeReceiptSave').disabled=!writable;feeCheckProviders()}}
async function feeSaveSettings(){
 if(!writable||failed)return;const b=$('feeReceiptSave'),mode=$('feeReceiptMode').value;if(!feeModes.has(mode)||b.disabled)return;
 b.disabled=true;db.settings.feeReceiptMode=mode;save();await queue;b.disabled=false;if(!failed){feeProviderChecked=false;feeCheckProviders();window.AOPDialog.toast('Receipt preference saved. Automatic sending requires connected providers.')}
}
function feeDialogCopy(text,field,status){const done=()=>status.textContent='Copied. Paste into your messaging app.';if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(done).catch(()=>{field.focus();field.select();status.textContent='Select and copy the receipt text.'});}else{field.focus();field.select();try{if(document.execCommand('copy'))done();else status.textContent='Select and copy the receipt text.'}catch{status.textContent='Select and copy the receipt text.'}}}
function feeOpenReceipt(id,note='',providedEvent=null){
 const inv=db.invoices.find(x=>x.id===id);if(!inv||!(Number(inv.received)>0))return;
 const latest=inv.lastPaymentReceipt,event=providedEvent||(latest&&Number.isFinite(Date.parse(latest.at))&&feeRound(inv.received)===latest.received&&feeRound(inv.due)===latest.due?latest:null);
 const message=feeReceiptText(inv,event),phone=feePhone(inv.phone);
 $('feeReceiptDialog')?.remove();
 const dialog=document.createElement('dialog');dialog.id='feeReceiptDialog';dialog.setAttribute('aria-label','Fee payment receipt');
 const head=document.createElement('h2');head.textContent='Fee payment receipt / फी जमा पावती';
 const caption=document.createElement('p');caption.textContent=note||'Review the payment details and confirm the client agrees to receive this message.';
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent=phone?'Client mobile: +'+phone:'No valid Indian mobile number; update the invoice or copy the message.';
 const field=document.createElement('textarea');field.value=message;field.readOnly=true;field.setAttribute('aria-label','Receipt message');
 const actions=document.createElement('div');actions.className='fee-receipt-actions';
 const btn=(label,cls,action,disabled=false)=>{const el=document.createElement('button');el.type='button';el.className='btn '+cls;el.textContent=label;el.disabled=disabled;el.onclick=action;actions.append(el);return el};
 btn('WhatsApp','fee-whatsapp',()=>{if(phone)window.location.assign('https://wa.me/'+phone+'?text='+encodeURIComponent(message))},!phone);
 btn(navigator.userAgent.includes('AdvProDailyReminder/')?'Copy for SMS':'SMS','light',()=>{if(!phone)return;if(navigator.userAgent.includes('AdvProDailyReminder/')){feeDialogCopy(message,field,status);return}window.location.assign('sms:+'+phone+'?body='+encodeURIComponent(message))},!phone);
 btn('Copy message','light',()=>feeDialogCopy(message,field,status));
 btn('Invoice PDF','gold',()=>{dialog.close();shareWhatsApp(id)});
 const close=document.createElement('button');close.type='button';close.className='btn light fee-receipt-close';close.textContent='Close';close.onclick=()=>dialog.close();
 dialog.append(head,caption,status,field,actions,close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
async function feeAfterPayment(id,event){
 if(!event||failed||feeMode()==='off')return;
 const inv=db.invoices.find(x=>x.id===id);if(!inv||inv.lastPaymentReceipt?.id!==event.id)return;
 const mode=feeMode();
 if(mode==='manual'){feeOpenReceipt(id,'Payment saved. Send the confirmation if the client has consented.',event);return;}
 if(!feeValidConsent(inv)){feeOpenReceipt(id,'Payment saved. Automatic messaging skipped: client consent or valid mobile is missing. Edit the invoice to record consent.',event);return}
 try{
  const response=await feeReceiptApi({action:'send',invoiceId:id,eventId:event.id});
  const expected=mode==='both'?['whatsapp','sms']:[mode],results=response.results||{};
  const accepted=expected.filter(ch=>results[ch]==='accepted');
  if(accepted.length===expected.length){window.AOPDialog.toast('Payment saved. Receipt accepted by '+accepted.join(' + ')+'. Delivery confirmation is pending.');return}
  if(accepted.length||expected.some(ch=>['unknown','claimed'].includes(results[ch]))){window.AOPDialog.toast('Payment saved. Some message results are pending or accepted; verify provider reports before resending.');return;}
  feeOpenReceipt(id,'Payment saved. Automatic receipt was not sent: provider setup or delivery availability required. You may send manually.',event);
 }catch{window.AOPDialog.toast('Payment saved. Message status unavailable; check the provider before resending.')}
}

function reminderToday(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function reminderDateValid(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00');return !isNaN(d)&&d.getFullYear()===Number(v.slice(0,4))&&d.getMonth()+1===Number(v.slice(5,7))&&d.getDate()===Number(v.slice(8))}
function setPaymentReminder(id){const x=db.invoices.find(i=>i.id===id);if(!x||!(Number(x.due)>0))return;document.getElementById('reminderEditor')?.remove();const overlay=document.createElement('div');overlay.id='reminderEditor';overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#0009;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';overlay.innerHTML='<div role="dialog" aria-modal="true" aria-label="Payment Reminder" style="background:#fff;color:#14243a;width:100%;max-width:420px;max-height:85vh;overflow:auto;padding:20px;border-radius:16px;box-sizing:border-box"><h2>Payment Reminder</h2><p id="reminderClient"></p><div class="field"><label for="reminderDateInput">Reminder Date</label><input id="reminderDateInput" type="date" style="width:100%;min-height:48px"></div><div class="field"><label for="reminderRepeatInput">Repeat Reminder</label><select id="reminderRepeatInput" style="width:100%;min-height:48px"><option value="0">Only once</option><option value="3">Every 3 days</option><option value="7">Every 7 days</option><option value="30">Every 30 days</option></select></div><p id="reminderError" role="status" style="color:#a22"></p><div style="display:grid;gap:8px"><button class="btn gold" id="reminderSave">Save Reminder</button><button class="btn light" id="reminderCancel">Cancel</button><button class="btn danger" id="reminderRemove">Remove Reminder</button></div></div>';document.body.append(overlay);$('reminderClient').textContent=x.client+' · '+money(x.due);$('reminderDateInput').value=x.reminderDate||reminderToday();$('reminderRepeatInput').value=String(x.reminderRepeat||0);$('reminderCancel').onclick=()=>overlay.remove();$('reminderRemove').onclick=()=>{delete x.reminderDate;delete x.reminderRepeat;save();overlay.remove();renderDashboard()};$('reminderSave').onclick=()=>{const date=$('reminderDateInput').value;if(!reminderDateValid(date)){$('reminderError').textContent='Please select a valid date.';return}x.reminderDate=date;x.reminderRepeat=Number($('reminderRepeatInput').value);save();overlay.remove();renderDashboard();showTab('dashboard');window.scrollTo(0,0)}}
function renderPaymentReminders(){const host=$('paymentReminderRows');if(!host)return;host.replaceChildren();const list=db.invoices.filter(x=>Number(x.due)>0&&reminderDateValid(x.reminderDate||'')).sort((a,b)=>a.reminderDate.localeCompare(b.reminderDate));if(!list.length){host.textContent='No scheduled payment reminders.';return}for(const x of list){const card=document.createElement('div');card.className='notice';const label=document.createElement('strong');label.textContent=x.client+' · '+x.number+' · '+money(x.due);card.append(label);const info=document.createElement('div');info.textContent=(x.reminderDate<reminderToday()?'Overdue · ':x.reminderDate===reminderToday()?'Due today · ':'Upcoming · ')+x.reminderDate;card.append(info);const actions=document.createElement('div');actions.className='actions';for(const [name,fn] of [['WhatsApp',()=>paymentReminderWhatsApp(x.id)],['Edit',()=>setPaymentReminder(x.id)],['Mark completed',()=>completePaymentReminder(x.id)]]){const b=document.createElement('button');b.className='btn light';b.textContent=name;b.onclick=fn;actions.append(b)}card.append(actions);host.append(card)}}
function paymentReminderWhatsApp(id){const x=db.invoices.find(i=>i.id===id);if(!x||!(Number(x.due)>0))return;let phone=String(x.phone||'').replace(/\D/g,'');if(phone.length===10)phone='91'+phone;else if(phone.startsWith('00'))phone=phone.slice(2);if(!/^[1-9]\d{7,14}$/.test(phone)){const host=$('paymentReminderRows');const p=document.createElement('p');p.setAttribute('role','alert');p.textContent='Add a valid client mobile number to the invoice first.';host.prepend(p);return}const clean=v=>String(v||'').replace(/[\r\n*_~`]/g,' ').trim();const due=reminderDateValid(x.dueDate||'')?x.dueDate.split('-').reverse().join('/'):'निर्धारित नाही';const msg=['*'+clean(db.settings.name||'ADVOCATE')+'*','Advocate & Legal Services','────────────────────','','*PAYMENT REMINDER*','वकील फी स्मरणपत्र','','आदरणीय '+clean(x.client)+',','','आपल्या प्रकरणासंदर्भातील व्यावसायिक फीचा तपशील खालीलप्रमाणे आहे.','','*Invoice No.* : '+clean(x.number),'*Due Date* : '+due,'','────────────────────','एकूण फी : '+money(x.total),'जमा रक्कम : '+money(x.received),'','*BALANCE PAYABLE*','*'+money(x.due)+'*','────────────────────','','कृपया उपरोक्त थकित फी लवकरात लवकर जमा करावी, ही विनंती.','','रक्कम यापूर्वी जमा केली असल्यास कृपया या स्मरणपत्राकडे दुर्लक्ष करावे.','','आपल्या सहकार्याबद्दल धन्यवाद.','','*Regards,*','*'+clean(db.settings.name||'Advocate')+'*','Advocate & Legal Services','','_This is a system-generated payment reminder._'].join('\n');window.location.assign('https://wa.me/'+phone+'?text='+encodeURIComponent(msg))}
function completePaymentReminder(id){const x=db.invoices.find(i=>i.id===id);if(!x)return;x.reminderHistory=Array.isArray(x.reminderHistory)?x.reminderHistory:[];x.reminderHistory.push({date:reminderToday(),scheduled:x.reminderDate,due:x.due});if(x.reminderRepeat>0){const d=new Date(reminderToday()+'T12:00:00');d.setDate(d.getDate()+x.reminderRepeat);x.reminderDate=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}else delete x.reminderDate;save();renderDashboard()}


function renderLegacyDashboard(){renderPaymentReminders();renderHearings();let a=db.invoices.reduce((s,x)=>s+x.total,0),r=db.invoices.reduce((s,x)=>s+x.received,0);$('sInvoiced').textContent=money(a);$('sReceived').textContent=money(r);$('sDue').textContent=money(a-r);$('sCount').textContent=db.invoices.length;$('recentRows').innerHTML=db.invoices.slice(0,6).map(x=>`<tr><td>${esc(x.number)}</td><td>${esc(x.date)}</td><td>${esc(x.client)}</td><td>${money(x.total)}</td><td>${money(x.due)}</td><td><button class="btn light" onclick="viewInvoice('${x.id}')">View</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">No invoices yet.</td></tr>'}
function homeElem(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el}
function homeBtn(label,kind,action){const btn=homeElem('button','btn '+kind,label);btn.type='button';btn.onclick=action;return btn}
function homeNumber(value){const n=Number(value);return Number.isFinite(n)?n:0}
function homeMoney(rows,key){return rows.reduce((sum,x)=>sum+Math.round(homeNumber(x[key])*100),0)/100}
function homeDate(d){return caseValidDay(d)?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):String(d||'Date not saved')}
function homeOpenDiary(){showTab('caseList');window.AOPPremium?.openCalendar();$('caseDiaryDetails')?.scrollIntoView({block:'start',behavior:'smooth'})}
function homeGoto(id){showTab(id);window.scrollTo(0,0)}
function homePaymentReminders(){
 const host=$('paymentReminderRows'),day=reminderToday(),list=db.invoices.filter(x=>Number(x.due)>0&&reminderDateValid(x.reminderDate||'')).sort((a,b)=>a.reminderDate.localeCompare(b.reminderDate));host.replaceChildren();$('dashPaymentCount').textContent=String(list.length);
 if(!list.length){host.append(homeElem('div','home-empty','No scheduled payment reminders. Set a reminder from an unpaid invoice.'));return}
 for(const x of list){
  const card=homeElem('article','home-payment-card'),top=homeElem('div','home-payment-top'),main=homeElem('div','home-payment-main');main.append(homeElem('strong','',x.client||'Client'),homeElem('span','',x.number||'Invoice'));
  top.append(main,homeElem('strong','home-payment-amount',money(x.due)));
  const status=x.reminderDate<day?'Overdue':x.reminderDate===day?'Due today':'Upcoming';
  const info=homeElem('div','home-payment-status'+(x.reminderDate<=day?' is-due':''),status+' · '+homeDate(x.reminderDate)),actions=homeElem('div','home-payment-actions');
  for(const [label,action] of [['WhatsApp',()=>paymentReminderWhatsApp(x.id)],['Edit',()=>setPaymentReminder(x.id)],['Mark completed',()=>completePaymentReminder(x.id)]])actions.append(homeBtn(label,'light',action));
  card.append(top,info,actions);host.append(card)
 }
}
function homeCourtReminders(){
 const now=today();
 const list=(db.ecourtCases||[]).filter(x=>!caseDisposed(x)&&caseValidDay(x.date_next_list)&&x.date_next_list===now).sort((a,b)=>a.date_next_list.localeCompare(b.date_next_list));
 const host=$('hearingRows');host.replaceChildren();$('hearingNotice').hidden=false;
 if(!list.length){const empty=homeElem('div','home-empty');smartLabel(empty,'homeNoHearingsToday');host.append(empty);return}
 for(const x of list){
  const d=new Date(x.date_next_list+'T00:00:00Z'),row=homeElem('article','home-hearing'+(x.date_next_list===now?' is-today':'')),tile=homeElem('div','home-date-tile'),info=homeElem('div','home-hearing-info');
  tile.append(homeElem('strong','',String(d.getUTCDate()).padStart(2,'0')),homeElem('span','',new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',month:'short'}).format(d)));
  info.append(homeElem('strong','',casePartyTitle(x)),homeElem('span','','Today · '+caseTitle(x)),homeElem('span','',[x.establishment_name,x.purpose_name].filter(Boolean).join(' · ')||'Court / stage not recorded'),homeBtn('Case details','light',()=>editLocalCase(x)));
  row.append(tile,info);host.append(row)
 }
}
function homeRecentInvoices(){
 const host=$('recentRows');host.replaceChildren();
 if(!db.invoices.length){host.append(homeElem('div','home-empty','No invoices yet. Create your first fee invoice.'));return}
 for(const x of db.invoices.slice(0,6)){
  const row=homeElem('article','home-invoice'),info=homeElem('div','home-invoice-info'),side=homeElem('div','home-invoice-side'),due=homeNumber(x.due),received=homeNumber(x.received),status=due<=0?'Paid':received>0?'Partial':'Unpaid';
  info.append(homeElem('strong','',x.client||'Client'),homeElem('span','',[x.number,homeDate(x.date)].filter(Boolean).join(' · ')),homeElem('span','home-invoice-meta','Total '+money(homeNumber(x.total))+' · Due '+money(due)));
  side.append(homeElem('span','home-status'+(status==='Paid'?' is-paid':''),status),homeBtn('View','light',()=>viewInvoice(x.id)));
  row.append(info,side);host.append(row)
 }
}

function syncHomeProfile(){
 const name=$('dashOfficeName');if(!name)return;const st=db.settings||{};
 const officeName=String(st.name||'').trim();name.textContent=officeName||'Advocate Office PRO';
 const cleaned=officeName.replace(/^(adv\.?|advocate)\s+/i,'').trim();const initials=cleaned.split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase()||'AP';$('dashProfileInitials').textContent=initials;
 const contact=String(st.contact||'').trim().replace(/[^\s,;|]+@[^\s,;|]+/g,'');const phone=contact.match(/\+?\d[\d ().-]{5,}\d/g)?.find(v=>v.replace(/\D/g,'').length>=7&&v.replace(/\D/g,'').length<=15)||String(cloud.registrationMobile||'').trim();
 const values=[['Address',String(st.address||'').trim()],['Mobile',phone],['Enrollment',String(st.enroll||'').trim()]];let shown=false;
 for(const [key,value] of values){const row=$('dashProfile'+key+'Row'),target=$('dashProfile'+key);target.textContent=value;row.hidden=!value;shown=shown||!!value}
 $('dashProfileDetails').hidden=!shown;
 const photo=$('officePhoto'),hasPhoto=validBrand(st.photo);photo.hidden=!hasPhoto;$('dashProfileInitials').hidden=hasPhoto;if(hasPhoto){if(photo.getAttribute('src')!==st.photo)photo.src=st.photo}else photo.removeAttribute('src');
}

/* Smart home: read-only counts and search over the authenticated workspace already in memory. */
let smartPending=0,smartSaved=false;
const smartL10n={"homeNoHearingsToday":{"en":"No saved hearings for today.","mr":"आज कोणतीही जतन केलेली सुनावणी नाही."},"smartSearch":{"en":"Search your office","mr":"कार्यालयात शोधा"},"smartOverview":{"en":"Today's overview","mr":"आजचा आढावा"},"smartHearings":{"en":"Today's hearings","mr":"आजच्या सुनावण्या"},"smartUpcoming":{"en":"Next 7 days","mr":"पुढील ७ दिवस"},"smartTasks":{"en":"Open tasks","mr":"प्रलंबित कामे"},"smartQuick":{"en":"Quick actions","mr":"जलद कृती"},"smartClient":{"en":"New client","mr":"नवीन पक्षकार"},"smartExpense":{"en":"Add expense","mr":"खर्च जोडा"},"smartProfile":{"en":"Office details","mr":"कार्यालयाची माहिती"},"smartAllTools":{"en":"Show all tools","mr":"सर्व साधने दाखवा"},"smartFavorites":{"en":"Show favorites","mr":"आवडती साधने दाखवा"},"smartCustomize":{"en":"Choose favorite tools","mr":"आवडती साधने निवडा"},"smartReminders":{"en":"Reminder center","mr":"स्मरणपत्र केंद्र"},"smartAppointments":{"en":"Today's appointments","mr":"आजच्या भेटी"},"smartDueTasks":{"en":"Tasks due today or earlier","mr":"आजची किंवा थकीत कामे"},"smartDueFees":{"en":"Payment reminders due","mr":"बाकी फी स्मरणपत्रे"},"smartNoResults":{"en":"No matching saved records","mr":"जुळणारी नोंद नाही"},"smartLoaded":{"en":"Cloud data loaded","mr":"क्लाउड माहिती लोड झाली"},"smartSaving":{"en":"Saving changes…","mr":"बदल जतन होत आहेत…"},"smartSaved":{"en":"Changes saved","mr":"बदल जतन झाले"},"smartFailed":{"en":"Save failed – export backup","mr":"जतन अयशस्वी – बॅकअप घ्या"},"smartOffline":{"en":"Offline – connection needed","mr":"ऑफलाइन – इंटरनेट आवश्यक"},"smartHint":{"en":"Party name, CNR, client or invoice","mr":"पक्षकार, CNR, ग्राहक किंवा बिल"}};
function smartLabel(host,key){
 const row=smartL10n[key];if(!host||!row)return;
 const secondary=homeElem('span','aop-secondary aop-line',row.mr);
 secondary.dataset.aopL10n=key;secondary.lang='mr';secondary.dir='ltr';
 host.replaceChildren(document.createTextNode(row.en+' '),secondary);
}
function smartSet(id,value){const el=$(id);if(el)el.textContent=String(value)}
function smartSync(){
 const host=$('smartSync');if(!host)return;
 const [state,key]=failed?['failed','smartFailed']:navigator.onLine===false?['offline','smartOffline']:smartPending?['saving','smartSaving']:smartSaved?['saved','smartSaved']:['loaded','smartLoaded'];
 if(host.dataset.state!==state){host.dataset.state=state;smartLabel($('smartSyncText'),key)}
}
function smartRecords(key){const rows=db.legalWorkspaceV1?.[key];return Array.isArray(rows)?rows.filter(x=>x&&typeof x==='object'):[]}
function smartSnapshot(){
 const day=today(),end=new Date(day+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+7);const until=end.toISOString().slice(0,10);
 const active=(db.ecourtCases||[]).filter(x=>!caseDisposed(x)&&caseValidDay(x.date_next_list));
 const openTask=x=>!['completed','cancelled','canceled'].includes(String(x.status||'').trim().toLowerCase());
 const tasks=smartRecords('planner').filter(openTask),staffTasks=Array.isArray(db.staffManagement?.tasks)?db.staffManagement.tasks.filter(x=>x&&typeof x==='object'&&openTask(x)):[];
 return {hearings:active.filter(x=>x.date_next_list===day).length,upcoming:active.filter(x=>x.date_next_list>day&&x.date_next_list<=until).length,
  tasks:tasks.length,dueTasks:tasks.filter(x=>caseValidDay(x.date)&&x.date<=day).length,staffPending:staffTasks.length,staffDue:staffTasks.filter(x=>caseValidDay(x.due)&&x.due<=day).length,
  appointments:smartRecords('appointment').filter(x=>x.status==='Scheduled'&&x.date===day).length,
  dueFees:db.invoices.filter(x=>Number(x.due)>0&&reminderDateValid(x.reminderDate||'')&&x.reminderDate<=day).length,
  balance:db.invoices.reduce((sum,x)=>sum+Math.max(0,Math.round(homeNumber(x.due)*100)),0)/100};
}
function smartNormalize(v){return String(v??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim()}
function smartSearch(){
 const input=$('smartSearchInput'),host=$('smartSearchResults');if(!input||!host)return;
 const raw=input.value.trim(),words=smartNormalize(raw).split(' ').filter(Boolean);host.replaceChildren();host.hidden=!words.length;if(!words.length)return;
 const matches=v=>{const hay=smartNormalize(v);return words.every(w=>hay.includes(w))};
 const cases=[],clients=[],invoices=[];
 for(const x of db.ecourtCases||[]){
   const title=casePartyTitle(x),meta=[caseTitle(x),x.cino,x.establishment_name].filter(Boolean).join(' · ');
   if(matches([title,meta,...casePartyNames(x,'p'),...casePartyNames(x,'r')].join(' ')))cases.push({title,meta,open:()=>{homeGoto('caseList');editLocalCase(x)}});
 }
 for(const [i,x] of db.clients.entries()){
   if(matches([x.name,x.caseNo,x.phone,x.court].filter(Boolean).join(' ')))clients.push({title:x.name||'Client',meta:[x.caseNo,x.court].filter(Boolean).join(' · '),open:()=>{homeGoto('clients');const row=$('clientRows')?.children[i];if(row){row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView({block:'center',behavior:'smooth'})}}});
 }
 for(const x of db.invoices){if(matches([x.client,x.number,x.caseNo,x.phone].filter(Boolean).join(' ')))invoices.push({title:x.client||'Invoice',meta:[x.number,x.caseNo].filter(Boolean).join(' · '),open:()=>viewInvoice(x.id)})}
 const merged=[...cases.slice(0,5).map(v=>({...v,type:'Case'})),...clients.slice(0,3).map(v=>({...v,type:'Client'})),...invoices.slice(0,3).map(v=>({...v,type:'Invoice'}))];
 if(!merged.length){const el=homeElem('p','home-empty');smartLabel(el,'smartNoResults');host.append(el);return}
 for(const m of merged){const b=homeElem('button','smart-result');b.type='button';b.append(homeElem('strong','',m.title),homeElem('small','',m.type+(m.meta?' · '+m.meta:'')));b.onclick=()=>{input.value='';host.replaceChildren();host.hidden=true;m.open()};host.append(b)}
}
function smartRefreshTools(){
 const grid=$('homeLegalGrid');if(!grid)return;
 for(const card of grid.querySelectorAll('.home-legal-card'))card.hidden=false;
}
function renderSmartHome(){
 if(!$('dashboard').classList.contains('hidden'))window.AOPBoard?.home?.();
 if(!$('smartReminderCenter'))return;const s=smartSnapshot();
 for(const [id,value] of Object.entries({smartUpcomingValue:s.upcoming,smartDue:money(s.balance),smartTasksValue:s.tasks+s.staffPending,smartReminderCount:s.hearings+s.dueTasks+s.staffDue+s.appointments+s.dueFees,smartRemStaff:s.staffPending,smartRemHearings:s.hearings,smartRemTasks:s.dueTasks,smartRemAppointments:s.appointments,smartRemFees:s.dueFees}))smartSet(id,value);
 smartSync();if($('smartSearchInput')?.value.trim())smartSearch();
}
function smartFocusSection(id){const el=$(id);if(el){el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});el.tabIndex=-1;el.focus({preventScroll:true})}}

/* Premium V6: private presentation preferences and recorded-work views. */
const v6Sections=[
 ['home-court-board','Smart Court Board','v6CourtBoard'],['smart-actions-section','Quick actions','smartQuick'],['home-legal-tools','Legal tools','tools'],['home-court-grid','Court reminders','reminder'],['home-shortcuts','Workspace','dashboard'],['home-finance','Fee overview','feeOverview'],['home-content-grid','Payment reminders / Invoices','paymentReminders'],['v6-recent','Recent recorded work','v6Recent'],['v6-financial','Weekly office cash flow','v6Financial']
];
const v6Catalog={"v6CourtBoard":{"en":"Smart Court Board","mr":"न्यायालयीन कामकाज"},"v6Create":{"en":"Create","mr":"तयार करा"},"v6Account":{"en":"Account","mr":"खाते"},"v6Layout":{"en":"Customize homepage","mr":"मुख्यपृष्ठ मांडणी"},"v6Recent":{"en":"Recent recorded work","mr":"अलीकडील जतन केलेली कामे"},"v6Financial":{"en":"Weekly office cash flow","mr":"साप्ताहिक कार्यालयीन हिशोब"},"v6Timeline":{"en":"Case timeline","mr":"प्रकरण कालक्रम"},"v6Restore":{"en":"Restore draft","mr":"मसुदा परत मिळवा"},"v6Remember":{"en":"Remember username on this device","mr":"या डिव्हाइसवर वापरकर्तानाव लक्षात ठेवा"},"v6LargeText":{"en":"Larger text","mr":"मोठा मजकूर"},"v6FullScreen":{"en":"Full-screen view","mr":"पूर्ण स्क्रीन"},"v6ExitFull":{"en":"Exit full screen","mr":"पूर्ण स्क्रीनमधून बाहेर"},"v6BillDetails":{"en":"Bill details","mr":"बिल तपशील"},"v6Review":{"en":"Review and save","mr":"तपासा आणि जतन करा"},"v6ResetLayout":{"en":"Reset layout","mr":"मांडणी पूर्ववत करा"},"v6FilterPage":{"en":"Filter this page","mr":"या पानावरील फिल्टर"},"v6Unblocked":{"en":"Unblocked accounts","mr":"अनब्लॉक केलेली खाती"}};
function v6Label(el,key,primary=null){
 const row=v6Catalog[key],en=primary||row?.en||key;const s=homeElem('span','aop-secondary aop-line',row?.mr||'');s.dataset.aopL10n=key;s.lang='mr';s.dir='ltr';el.replaceChildren(document.createTextNode(en+' '),s);return el;
}
function v6Pref(key){return 'advpro-v6-'+key+':'+String(cloud.userId||'')}
function v6Read(key,fallback){try{return JSON.parse(localStorage.getItem(v6Pref(key))||'null')??fallback}catch{return fallback}}
function v6Write(key,value){try{localStorage.setItem(v6Pref(key),JSON.stringify(value))}catch{}}
let v6Order=null;
function v6LayoutOrder(value){
 const valid=v6Sections.map(v=>v[0]),given=Array.isArray(value)?value.filter((x,i,a)=>valid.includes(x)&&a.indexOf(x)===i):[];const priority=['home-court-board','smart-actions-section','home-legal-tools'];return [...priority,...[...given,...valid.filter(x=>!given.includes(x))].filter(x=>!priority.includes(x))];
}
function v6RenderLayout(){
 const parent=$('dashboardV4'),anchor=$('smartSync'),host=$('v6LayoutOptions');if(!parent||!anchor||!host)return;
 v6Order=v6LayoutOrder(v6Order||v6Read('layout',null));
 // Keep identity/search at the top and sync/backup controls at the end.
 for(const name of v6Order){const el=parent.querySelector(':scope > .'+name);if(el)parent.insertBefore(el,anchor)}
 host.replaceChildren();
 for(const [i,name] of v6Order.entries()){const meta=v6Sections.find(x=>x[0]===name),row=homeElem('div','v6-layout-row'),title=v6Label(homeElem('strong',''),meta[2],meta[1]);const up=homeBtn('↑','light',()=>v6Move(i,-1)),down=homeBtn('↓','light',()=>v6Move(i,1));up.disabled=i<=3;down.disabled=i<3||i===v6Order.length-1;up.setAttribute('aria-label','Move '+meta[1]+' up');down.setAttribute('aria-label','Move '+meta[1]+' down');row.append(title,up,down);host.append(row)}
}
function v6Move(index,direction){const target=index+direction;if(index<3||target<3||target>=v6Order.length)return;[v6Order[index],v6Order[target]]=[v6Order[target],v6Order[index]];v6Write('layout',v6Order);v6RenderLayout()}
function v6RecentEntries(){
 const entries=[],day=today(),add=(date,title,description,action)=>{const d=String(date||'').slice(0,10);if(caseValidDay(d)&&d<=day)entries.push({date:d,title:String(title||'Record'),description,action})};
 for(const x of db.invoices||[])add(x.date,x.client||x.number,'Invoice · '+(x.number||''),()=>viewInvoice(x.id));
 for(const x of db.ecourtCases||[]){if(x.verifiedAt)add(x.verifiedAt,casePartyTitle(x),'Manually verified case',()=>navigateOffice('caseList','',()=>editLocalCase(x)));const last=Array.isArray(x.officeTimelineV1)?x.officeTimelineV1.at(-1):null;if(last?.at)add(last.at,casePartyTitle(x),'Case updated',()=>navigateOffice('caseList','',()=>editLocalCase(x)))}
 for(const [key,label] of [['draft','Draft'],['planner','Task'],['appointment','Appointment'],['diary','Diary']])for(const x of smartRecords(key))if(x.updatedAt)add(x.updatedAt,x.title,label,()=>navigateOffice('legalWorkspace',key));
 return entries.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6);
}
function v6LedgerWeek(){
 const end=today(),d=new Date(end+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-6);const start=d.toISOString().slice(0,10);
 const sum=rows=>rows.filter(x=>caseValidDay(x.date)&&x.date>=start&&x.date<=end).reduce((n,x)=>n+Math.max(0,Math.round(homeNumber(x.amount)*100)),0)/100;
 return {start,end,receipt:sum(db.dailyReceipts||[]),expense:sum(db.officeExpenses||[])};
}
function v6RenderHome(){
 const recent=$('v6RecentRows'),finance=$('v6FinanceBars');if(!recent||!finance)return;
 recent.replaceChildren();const list=v6RecentEntries();
 if(!list.length)recent.append(homeElem('p','home-empty','No recently dated saved work.'));
 for(const item of list){const b=homeElem('button','v6-recent-row');b.type='button';const text=homeElem('span','');text.append(homeElem('strong','',item.title),homeElem('small','',item.description+' · '+homeDate(item.date)));b.append(text,homeElem('span','','›'));b.onclick=item.action;recent.append(b)}
 const ledger=v6LedgerWeek();$('v6FinancePeriod').textContent=homeDate(ledger.start)+' – '+homeDate(ledger.end)+' · Saved wallet entries';finance.replaceChildren();const max=Math.max(1,ledger.receipt,ledger.expense);
 for(const [label,n,cls] of [['Receipts',ledger.receipt,'receipt'],['Expenses',ledger.expense,'expense']]){const row=homeElem('div','v6-finance-row'),heading=homeElem('div','v6-finance-label');heading.append(homeElem('span','',label),homeElem('strong','',money(n)));const bar=document.createElement('progress');bar.className=cls;bar.max=max;bar.value=n;bar.setAttribute('aria-label',label+' '+money(n));row.append(heading,bar);finance.append(row)}
 const net=homeElem('div','v6-finance-net');net.append(homeElem('span','','Net recorded flow'),homeElem('strong','',money(ledger.receipt-ledger.expense)));finance.append(net);
}
function v6RecordCaseChange(old,next){
 if(!next)return;const history=Array.isArray(old?.officeTimelineV1)?old.officeTimelineV1.filter(x=>x&&typeof x==='object').slice(-29):[];
 const fields=[['date_next_list','Hearing date'],['date_of_decision','Disposal date'],['purpose_name','Stage'],['disp_name','Result'],['representedRole','Representing']];
 const changes=fields.filter(([k])=>String(old?.[k]||'')!==String(next[k]||'')).map(([k,label])=>({label,before:String(old?.[k]||'').slice(0,200),after:String(next[k]||'').slice(0,200)}));
 if(!old||changes.length)history.push({at:new Date().toISOString(),kind:old?'Updated':'Created',changes});if(history.length)next.officeTimelineV1=history;
}
function v6CaseTimeline(x){
 const detail=caseElem('details','v6-case-timeline'),summary=v6Label(caseElem('summary',''),'v6Timeline');detail.append(summary);const ol=caseElem('ol','v6-timeline-list');
 const dates=[['Next saved hearing',x.date_next_list],['Disposal date',x.date_of_decision],['Manually verified',String(x.verifiedAt||'').slice(0,10)]];
 for(const [label,date] of dates){if(caseValidDay(date)){const li=caseElem('li','');li.append(caseElem('strong','',label),caseElem('span','',caseDateFormat(date)));ol.append(li)}}
 const history=Array.isArray(x.officeTimelineV1)?x.officeTimelineV1.slice(-30).reverse():[];
 for(const item of history){if(!item||!Number.isFinite(Date.parse(item.at)))continue;const li=caseElem('li','');li.append(caseElem('strong','',item.kind==='Created'?'Case added to office':'Recorded office update'),caseElem('span','',new Date(item.at).toLocaleString('en-IN')));for(const delta of Array.isArray(item.changes)?item.changes:[]){if(delta&&typeof delta==='object')li.append(caseElem('small','',String(delta.label||'Field')+': '+(delta.before||'—')+' → '+(delta.after||'—')))}ol.append(li)}
 if(!ol.children.length)detail.append(caseElem('p','muted','No saved timeline dates. New case changes will appear here.'));else detail.append(ol);return detail;
}
function v6TogglePreview(){const btn=$('v6FullScreen');if(!btn)return;const open=document.body.classList.toggle('v6-immersive');v6Label(btn,open?'v6ExitFull':'v6FullScreen');btn.setAttribute('aria-pressed',String(open));window.scrollTo(0,0)}
function v6OpenCreate(){
 const dlg=$('v6CreateDialog');if(!dlg||dlg.open||navPending||routeDecisionPending||typeof dlg.showModal!=='function')return;
 closeMobileMenu();for(const b of dlg.querySelectorAll('[data-create]'))b.disabled=!writable||failed;dlg.showModal();
}
function v6CreateAction(kind){
 const dlg=$('v6CreateDialog');if(dlg?.open)dlg.close();if(!writable||failed)return;
 if(kind==='case')navigateOffice('caseList','',()=>editLocalCase(null));
 if(kind==='invoice')navigateOffice('newInvoice','',()=>{if($('clientName'))$('clientName').focus()});
 if(kind==='client')navigateOffice('clients','',()=>$('cName')?.focus());
 if(kind==='draft')navigateOffice('legalWorkspace','draft',()=>window.AOPLegalTools?.newRecord?.('draft'));
 if(kind==='task')navigateOffice('legalWorkspace','planner',()=>window.AOPLegalTools?.newRecord?.('planner'));
 if(kind==='expense')navigateOffice('wallet','',()=>$('walletAddExpense')?.click());
}
function v6Init(){
 if(!$('v6CreateDialog'))return;
 for(const id of ['v6MobileCreate','v6DesktopCreate'])$(id).addEventListener('click',v6OpenCreate);
 $('v6CloseCreate').onclick=()=>$('v6CreateDialog').close();
 for(const b of $('v6CreateDialog').querySelectorAll('[data-create]'))b.onclick=()=>v6CreateAction(b.dataset.create);
 $('v6AccountSettings').onclick=()=>navigateOffice('settings','',()=>{$('v6Account').open=false});
 const large=$('v6LargerText');large.checked=!!v6Read('large-text',false);const setLarge=()=>{document.documentElement.dataset.v6Large=large.checked?'yes':'no';v6Write('large-text',large.checked)};setLarge();large.onchange=setLarge;
 document.addEventListener('click',e=>{const account=$('v6Account');if(account.open&&!account.contains(e.target))account.open=false});
 $('v6ResetLayout').onclick=()=>{v6Order=v6LayoutOrder(null);v6Write('layout',v6Order);v6RenderLayout()};v6RenderLayout();
 $('v6WalletLink').onclick=()=>navigateOffice('wallet');
 for(const b of document.querySelectorAll('[data-v6-step]'))b.onclick=()=>{const el=$(b.dataset.v6Step);if(el){el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});el.focus({preventScroll:true})}};
 // Swipes are limited to the navigation strip, never to editable content.
 const mobile=document.querySelector('.mobile-nav');let touch=null;
 mobile?.addEventListener('touchstart',e=>{const p=e.changedTouches[0];touch={x:p.clientX,y:p.clientY}}, {passive:true});
 mobile?.addEventListener('touchend',e=>{if(!touch)return;const p=e.changedTouches[0],dx=p.clientX-touch.x,dy=p.clientY-touch.y;touch=null;if(Math.abs(dx)<65||Math.abs(dx)<Math.abs(dy)*1.5)return;const pages=['dashboard','caseList','wallet'],at=pages.indexOf(navRoute.page);if(at>=0){const next=at+(dx<0?1:-1);if(pages[next])navigateOffice(pages[next])}}, {passive:true});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('v6-immersive'))v6TogglePreview()});
}

function initSmartHome(){
 if(!$('smartSearchInput'))return;
 const bind=(id,fn)=>{const el=$(id);if(el)el.addEventListener('click',fn)};
 $('smartSearchInput').addEventListener('input',smartSearch);
 $('smartSearchInput').addEventListener('keydown',e=>{if(e.key==='Escape'){e.currentTarget.value='';smartSearch()}else if(e.key==='Enter'){const first=$('smartSearchResults').querySelector('button');if(first){e.preventDefault();first.click()}}});
 bind('smartUpcomingBtn',()=>homeOpenDiary());bind('smartFeeBtn',()=>smartFocusSection('sDue'));
 bind('smartTasksBtn',()=>navigateOffice('legalWorkspace','planner'));
 bind('smartReminderHearings',()=>smartFocusSection('hearingNotice'));bind('smartReminderTasks',()=>navigateOffice('legalWorkspace','planner'));bind('smartReminderStaff',()=>navigateOffice('staffManagement'));bind('smartReminderAppointments',()=>navigateOffice('legalWorkspace','appointment'));bind('smartReminderFees',()=>smartFocusSection('paymentReminderRows'));
 for(const id of ['smartAddCase','smartAddClient','smartAddExpense'])$(id).disabled=!writable;
 bind('smartAddCase',()=>{if(writable){homeGoto('caseList');editLocalCase(null)}});
 bind('smartAddClient',()=>{if(writable){homeGoto('clients');$('cName').focus()}});
 bind('smartAddExpense',()=>{if(writable){homeGoto('wallet');$('walletAddExpense').click()}});
 smartRefreshTools();
 window.addEventListener('online',smartSync);window.addEventListener('offline',smartSync);
}

function renderHomeV4(){
 syncHomeProfile();
 $('premiumDate').textContent=new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(today()+'T00:00:00Z'));
 const billed=homeMoney(db.invoices,'total'),received=homeMoney(db.invoices,'received'),due=Math.round((billed-received)*100)/100;
 $('sInvoiced').textContent=money(billed);$('sReceived').textContent=money(received);$('sDue').textContent=money(due);$('sCount').textContent=String(db.invoices.length);
 const pct=billed>0?Math.max(0,Math.min(100,Math.round(received/billed*1000)/10)):0;
 $('dashCollectionRate').textContent=pct+'%';$('dashCollectionProgress').setAttribute('aria-valuenow',String(pct));$('dashCollectionBar').style.width=pct+'%';$('dashCollectionHint').textContent=billed>0?money(received)+' received of '+money(billed):'No billed fees yet';
 homePaymentReminders();homeCourtReminders();homeRecentInvoices();renderSmartHome();v6RenderHome()
}
function renderDashboard(){if($('dashboardV4'))renderHomeV4();else renderLegacyDashboard()}
if($('dashboardV4')){
 for(const [id,tab] of [['premiumNewBill','newInvoice'],['premiumOpenCases','caseList'],['dashOpenWallet','wallet'],['dashOpenClients','clients'],['dashOpenInvoices','invoices'],['dashFeeInvoices','invoices'],['dashRecentAll','invoices'],['dashBackupSettings','settings'],['dashEditProfile','settings']])$(id).onclick=()=>homeGoto(tab);
 $('dashRemindersDiary').onclick=homeOpenDiary;
}

const invoiceNative=navigator.userAgent.includes('AdvProDocumentNative/1');
const invoiceAndroid=(()=>{
 if(!invoiceNative)return null;
 const studioInfo=window.aopDocumentExportInfo,studioChunk=window.aopDocumentExportChunk;
 let ready=null;
 const visible=()=>!$('invoicePreview').classList.contains('hidden');
 const valid=()=>ready&&ready.controls.isConnected&&visible()&&window.aopOfficeReady&&
   !document.body.classList.contains('locked')&&ready.owner===cloud.userId;
 window.aopDocumentExportInfo=()=>{
   if(!visible())return studioInfo?.()||'';
   if(!valid())return '';
   const {token,name,size,data}=ready;
   return JSON.stringify({token,name,size,length:data.length});
 };
 window.aopDocumentExportChunk=(token,start,n)=>{
   if(!visible())return studioChunk?.(token,start,n)||'';
   return valid()&&token===ready.token&&Number.isInteger(start)&&start>=0&&Number.isInteger(n)&&n>0&&n<=65536?
     ready.data.slice(start,start+n):'';
 };
 return async function(blob,filename,controls,button){
   const owner=cloud.userId;
   if(blob.size>20*1024*1024)throw Error('PDF exceeds 20 MB. Reduce the photo or signature size.');
   const data=await new Promise((resolve,reject)=>{
     const reader=new FileReader();
     reader.onload=()=>resolve(String(reader.result).split(',')[1]);
     reader.onerror=()=>reject(Error('Cannot read PDF'));
     reader.readAsDataURL(blob);
   });
   if(!controls.isConnected||!owner||owner!==cloud.userId)return;
   if(!data?.startsWith('JVBERi0')||data.length!==4*Math.ceil(blob.size/3))throw Error('Invalid PDF');
   let base=filename.slice(0,-4).replace(/[\u202a-\u202e\u2066-\u2069]/g,'');
   const encoder=new TextEncoder();
   while(base.length>106||encoder.encode(base).length>240)base=Array.from(base).slice(0,-1).join('');
   const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
   ready={token,name:(base.trim()||'Invoice')+'.pdf',size:blob.size,data,owner,controls};
   const open=path=>{
     if(!valid()||ready.token!==token)return;
     location.href='advpro://document-pdf/'+path;
   };
   const direct=navigator.userAgent.includes('AdvProWhatsAppPdf/1');
   controls.textContent=direct?'PDF ready. Choose the recipient in WhatsApp. ':'PDF ready. Select WhatsApp from the share menu. ';
   button(direct?'WhatsApp PDF':'Share PDF · WhatsApp',()=>open(direct?'whatsapp':'share')).style.cssText='background:#08765a;color:white';
   button('Download PDF / सेव्ह करा',()=>open('save')).classList.add('gold');
   if(direct)button('Other apps',()=>open('share'));
 };
})();
async function shareWhatsApp(id){
 const x=db.invoices.find(i=>i.id===id); if(!x)return;
 viewInvoice(id);
 if(!invoiceNative)return prepareInvoicePdf(x);
}
async function prepareInvoicePdf(x){
 const actions=document.querySelector('#invoicePreview .actions');
 const old=document.getElementById('pdfShareControls'); if(old)old.remove();
 const controls=document.createElement('div'); controls.id='pdfShareControls'; controls.className='no-print actions'; controls.setAttribute('role','status'); controls.textContent='Preparing designed PDF…'; actions.after(controls);
 let phone=String(x.phone||'').replace(/\D/g,''); if(phone.length===10)phone='91'+phone; else if(phone.startsWith('00'))phone=phone.slice(2); if(!/^[1-9]\d{7,14}$/.test(phone))phone='';
 const chat=()=>window.open('https://wa.me/'+phone,'_blank','noopener,noreferrer');
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;b.onclick=fn;controls.append(b);return b;}
 try {
 if(typeof html2pdf!=='function'){await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/html2pdf.bundle.min.js';s.onload=resolve;s.onerror=()=>reject(Error('PDF library unavailable. Use Print / Save as PDF.'));document.head.append(s);});}if(typeof html2pdf!=='function')throw Error('PDF library unavailable');
 const sheet=document.querySelector('#invoicePreview .legal-sheet');
 await Promise.all([...sheet.querySelectorAll('img')].map(i=>i.decode().catch(()=>{}))); if(document.fonts)await document.fonts.ready;
 const safeName=v=>String(v||'').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/\s+/g,' ').trim().slice(0,100);const filename=(safeName(x.client)||'Client')+' - Invoice '+(safeName(x.number)||'Bill')+'.pdf';
 const capture=sheet.cloneNode(true);capture.classList.add('pdf-capture');const stage=document.createElement('div');stage.style.cssText='position:absolute;left:0;top:0;width:733px;background:white;z-index:2147483647;pointer-events:none';stage.append(capture);document.body.append(stage);let blob;try{for(const svg of capture.querySelectorAll('.adv-logo svg')){const copy=svg.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width','240');copy.setAttribute('height','240');const source=new Image();source.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));await source.decode();const raster=document.createElement('canvas');raster.width=240;raster.height=240;raster.getContext('2d').drawImage(source,0,0,240,240);const logo=document.createElement('img');logo.alt='Advocate logo';logo.src=raster.toDataURL('image/png');logo.style.cssText='display:block;width:100%;height:100%;object-fit:contain';svg.replaceWith(logo);}await Promise.all([...capture.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));const worker=html2pdf().set({margin:[8,8,8,8],filename,image:{type:'jpeg',quality:0.96},html2canvas:{scale:2,backgroundColor:'#ffffff',windowWidth:1000,scrollX:0,scrollY:0},jsPDF:{unit:'mm',format:'a4',orientation:'portrait',compress:true},pagebreak:{mode:[]}}).from(capture);const canvas=await worker.toCanvas().get('canvas');if(!canvas.width||!canvas.height)throw Error('Invalid invoice canvas');const template=await worker.toPdf().get('pdf');const out=template;if(typeof out.addImage!=='function')throw Error('PDF engine initialization failed');while(out.getNumberOfPages()>1)out.deletePage(out.getNumberOfPages());out.setFillColor(255,255,255);out.rect(0,0,210,297,'F');const width=194;const maxHeight=281;const ratio=canvas.height/canvas.width;if(ratio<=1.75){const w=Math.min(width,maxHeight/ratio);out.addImage(canvas.toDataURL('image/jpeg',0.96),'JPEG',(210-w)/2,8,w,w*ratio);}else{const sliceHeight=Math.floor(canvas.width*maxHeight/width);for(let y=0;y<canvas.height;y+=sliceHeight){if(y)out.addPage();const part=document.createElement('canvas');part.width=canvas.width;part.height=Math.min(sliceHeight,canvas.height-y);part.getContext('2d').drawImage(canvas,0,y,canvas.width,part.height,0,0,part.width,part.height);out.addImage(part.toDataURL('image/jpeg',0.96),'JPEG',8,8,width,part.height*width/part.width);}}blob=out.output('blob');}finally{stage.remove();}if(!blob||!blob.size)throw Error('Empty PDF');
 if(invoiceNative){await invoiceAndroid(blob,filename,controls,button);return;}
 let file=null;try{file=new File([blob],filename,{type:'application/pdf'});}catch(e){}
 const download=()=>{if(window.OfficePdf&&typeof window.OfficePdf.postMessage==='function'){const reader=new FileReader();reader.onload=()=>window.OfficePdf.postMessage(JSON.stringify({name:filename,base64:String(reader.result).split(',')[1]}));reader.onerror=()=>window.AOPDialog.alert('PDF read failed');reader.readAsDataURL(blob);return;}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);};
 controls.textContent='PDF ready. Choose WhatsApp and the client in the share menu, or download and attach in the client chat. ';
 if(file && navigator.share && navigator.canShare && navigator.canShare({files:[file]}))button('Share PDF (choose WhatsApp)',async()=>{try{await navigator.share({files:[file],title:filename});}catch(e){if(e.name!=='AbortError')window.AOPDialog.alert('Sharing unavailable. Use Download PDF and Open Client WhatsApp.');}});
 button('Download PDF',download);button('Open PDF',()=>{if(window.OfficePdf){download();return;}const url=URL.createObjectURL(blob);window.open(url,'_blank');setTimeout(()=>URL.revokeObjectURL(url),120000);});button('Open Client WhatsApp',chat);
 }catch(e){if(invoiceNative){controls.textContent='PDF unavailable. '+e.message+' ';button('Retry PDF',()=>prepareInvoicePdf(x));return;}controls.textContent='PDF generation unavailable: '+e.message+' Use Print / Save as PDF and attach the saved file in WhatsApp. ';button('Print / Save as PDF',()=>printOfficeInvoice());button('Open Client WhatsApp',chat);}
}
function renderInvoices(){let q=$('invoiceSearch').value.toLowerCase();$('invoiceRows').innerHTML=db.invoices.filter(x=>[x.number,x.client,x.caseNo].join(' ').toLowerCase().includes(q)).map(x=>`<tr><td>${esc(x.number)}</td><td>${esc(x.date)}</td><td>${esc(x.client)}<br><small>${esc(x.caseNo)}</small></td><td>${money(x.total)}</td><td>${money(x.received)}</td><td>${money(x.due)}</td><td><button class="btn light" onclick="viewInvoice('${x.id}')">View / PDF</button> <button class="btn" style="background:#128c7e;color:white" onclick="shareWhatsApp('${x.id}')">WhatsApp PDF</button> <button class="btn gold" onclick="editInvoice('${x.id}')">Edit</button> <button class="btn light" onclick="recordPayment('${x.id}')">Payment</button> ${Number(x.received)>0?`<button class="btn light" onclick="feeOpenReceipt('${x.id}')">Receipt</button>`:""} ${Number(x.due)>0?`<button class="btn gold" onclick="setPaymentReminder(\'${x.id}\')">Reminder</button>`:""} <button class="btn danger" onclick="deleteInvoice('${x.id}')">Delete</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">No invoices found.</td></tr>'}
$('invoiceSearch').oninput=renderInvoices;
function editInvoice(id){let x=db.invoices.find(i=>i.id===id);if(!x)return;invoiceClientPicker?.reset();editingInvoiceId=id;$('formTitle').textContent='बिलमध्ये बदल / Edit Invoice';aopUiLabel($('formTitle'),'बिलमध्ये बदल / Edit Invoice');$('saveInvoice').textContent='Update Invoice';aopUiLabel($('saveInvoice'),'Update Invoice');$('cancelEdit').style.display='inline-block';$('invNo').value=x.number;$('invDate').value=x.date;$('dueDate').value=x.dueDate||x.date;$('clientName').value=x.client;$('clientPhone').value=x.phone||'';$('feeMessageConsent').checked=feeValidConsent(x);$('caseNo').value=x.caseNo||'';$('court').value=x.court||'';$('status').value=x.status||'Unpaid';$('paymentMode').value=x.paymentMode||'Cash';$('discount').value=x.discount||0;$('received').value=x.received||0;$('notes').value=x.notes||'';$('itemRows').innerHTML='';(x.items||[]).forEach(it=>addItem(it.description,it.qty,it.rate));if(!x.items?.length)addItem();calc();showTab('newInvoice')}
$('cancelEdit').onclick=()=>resetForm();
function printOfficeInvoice(){document.body.classList.add('print-invoice');if(window.OfficePdf&&typeof window.OfficePdf.postMessage==='function'){window.OfficePdf.postMessage(JSON.stringify({action:'print'}));return;}window.print();}
function viewInvoice(id){let x=db.invoices.find(i=>i.id===id);if(x)preview(x)}
function preview(x){let s=db.settings;let p=$('invoicePreview');p.innerHTML=`<div class="no-print actions"><button type="button" class="btn light" id="v6FullScreen" onclick="v6TogglePreview()">Full-screen view</button>${invoiceNative?'':`<button class="btn gold" onclick="printOfficeInvoice()">Print / Save as PDF</button><button class="btn" style="background:#128c7e;color:white" onclick="shareWhatsApp('${x.id}')">Share Invoice PDF</button>`}${Number(x.received)>0?`<button class="btn light" onclick="feeOpenReceipt('${x.id}')">Fee receipt</button>`:""}<button class="btn light" onclick="officeBack()">Back</button></div><article class="legal-sheet"><div class="legal-banner">${brandingImage(s.photo,'invoice-profile','Advocate photo')}<div class="adv-logo">
<svg viewBox="0 0 100 100" role="img" xmlns="http://www.w3.org/2000/svg">
<circle cx="50" cy="50" r="46" fill="none" stroke="#d7ad56" stroke-width="3"/>
<circle cx="50" cy="50" r="40" fill="none" stroke="#d7ad56" stroke-width="1" opacity=".7"/>
<path d="M50 20V72M35 76H65M42 82H58M28 31H72M50 25L28 31M50 25L72 31" fill="none" stroke="#f3d58c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M28 31L17 52H39L28 31ZM72 31L61 52H83L72 31Z" fill="none" stroke="#f3d58c" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M17 52Q28 60 39 52M61 52Q72 60 83 52" fill="none" stroke="#f3d58c" stroke-width="2"/>
<path d="M42 20H58" stroke="#f3d58c" stroke-width="3" stroke-linecap="round"/>
</svg></div><div><h2>${esc(s.name||'Advocate')}</h2><div class="subtitle">ADVOCATE &amp; LEGAL SERVICES</div><div class="office">${esc(s.address||'')}<br>${esc(s.contact||'')}<br>${s.enroll?'Enrollment No.: '+esc(s.enroll):''}</div></div></div><div class="legal-title"><div><h2>PROFESSIONAL FEE BILL</h2><small>व्यावसायिक वकील फी बिल</small></div><div><b>${esc(x.number)}</b><br>Date: ${esc(x.date)}<br>Due: ${esc(x.dueDate)}</div></div><div class="legal-client"><small>BILL TO / पक्षकार</small><br><strong>${esc(x.client)}</strong><br>${esc(x.phone)}<br>Case No. / प्रकरण क्र.: ${esc(x.caseNo||'—')}<br>Court / न्यायालय: ${esc(x.court||'—')}</div><div class="invoice-items"><table><thead><tr><th>#</th><th>Description</th><th>Qty</th><th>Rate</th><th class="right">Amount</th></tr></thead><tbody>${x.items.map((it,i)=>`<tr><td>${i+1}</td><td>${esc(it.description)}</td><td>${it.qty}</td><td>${money(it.rate)}</td><td class="right">${money(it.amount)}</td></tr>`).join('')}</tbody></table></div><div class="totalbox"><div class="totalrow"><span>Subtotal</span><b>${money(x.subtotal)}</b></div><div class="totalrow"><span>Discount</span><b>${money(x.discount)}</b></div><div class="totalrow grand"><span>Total</span><b>${money(x.total)}</b></div><div class="totalrow"><span>Received</span><b>${money(x.received)}</b></div><div class="totalrow balance-line"><span>Balance Due / बाकी</span><b>${money(x.due)}</b></div></div><div style="margin-top:15px"><b>Payment Status:</b> ${esc(x.status)} &nbsp; <b>Mode:</b> ${esc(x.paymentMode)}<br><b>Notes:</b> ${esc(x.notes||'-')}</div><div class="invoice-footer"><div>${s.upi?'UPI: '+esc(s.upi):'Thank you.'}<br><small>Computer-generated fee invoice.</small></div><div class="signature">${brandingImage(s.signature,'invoice-signature','Authorized signature')}${brandingImage(s.stamp,'invoice-stamp','Office stamp')}<b>${esc(s.name||'Advocate')}</b><small>Authorized Signature / स्वाक्षरी</small></div></div><div class="footnote">PROFESSIONAL FEE BILL · COMPUTER GENERATED</div></article>`;showTab('invoicePreview');if(invoiceNative)prepareInvoicePdf(x)}
// Case file edits use the same versioned office save queue and receipt rules as the invoice screen.
async function saveCaseFinance(ref,kind,entry,original,patch){
 const invoice=kind==="invoice",records=invoice?db.invoices:db.officeExpenses;
 const keyOf=x=>invoice?x.id:x.p3ExpenseId;
 const key=kind+":"+keyOf(entry);
 const links=db.legalWorkspaceV1?.financeLinks?.filter(row=>row.items.includes(key))||[];
 if(!writable||cloud.permission!=="owner"||failed||feePaymentBusy||(!invoice&&kind!=="expense")||
    !keyOf(entry)||!records.includes(entry)||records.filter(x=>keyOf(x)===keyOf(entry)).length!==1||
    links.length!==1||links[0].id!==ref||JSON.stringify(entry)!==original||
    db.ecourtCases.filter(c=>String(c.cino).toUpperCase()===ref).length!==1)
  throw Error("Access or record changed. Reopen the case before editing.");
 const n=invoice?patch.received:patch.amount;
 if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(Math.round(n*100))||feeRound(n)!==n)throw Error("Check the amount.");
 if(invoice){
  if(editingInvoiceId===entry.id)throw Error("Finish the open invoice edit first.");
  if(!Number.isFinite(Number(entry.total))||entry.total==null||n>feeRound(entry.total))throw Error("Check the invoice total.");
 }else if(entry.staffPayment||n<=0||!reminderDateValid(patch.date)||!patch.description?.trim())throw Error("Check expense details. Use Payroll for staff payments.");
 feePaymentBusy=true;
 try{
  let event;
  if(invoice){
   const previous=Number(entry.received)||0;
   const updated={...entry,received:n,due:feeRound(feeRound(entry.total)-n)};
   updated.status=updated.due===0?"Paid":n===0?"Unpaid":"Partial";
   event=feeReceiptEvent(updated,previous);
   if(!event&&feeRound(previous)!==n){delete updated.lastPaymentReceipt;delete entry.lastPaymentReceipt}
   Object.assign(entry,updated)
  }else Object.assign(entry,{amount:n,date:patch.date,description:patch.description.trim()});
  save();await queue;
  if(failed)return false;
  try{if(invoice)renderInvoices();else cashRender();renderDashboard()}catch{window.AOPDialog.toast("Saved. Refresh to update the dashboard.")}
  if(event&&feeMode()!=="off")await feeAfterPayment(entry.id,event);
  return true
 }finally{feePaymentBusy=false}
}
async function recordPayment(id){if(!writable||failed||feePaymentBusy)return;const x=db.invoices.find(i=>i.id===id);if(!x)return;let n=await window.AOPDialog.prompt('Enter additional payment received (₹):',String(x.due),'decimal');if(n===null||!db.invoices.includes(x)||feePaymentBusy)return;n=feeRound(n);if(!Number.isFinite(n)||n<=0||n>feeRound(x.due)){window.AOPDialog.alert('Valid amount up to balance due is required.');return}feePaymentBusy=true;try{const previous=Number(x.received)||0;x.received=feeRound(previous+n);x.due=feeRound(x.total-x.received);x.status=x.due===0?'Paid':'Partial';const event=feeReceiptEvent(x,previous);save();await queue;if(failed)return;renderInvoices();renderDashboard();if(event&&feeMode()!=='off')await feeAfterPayment(id,event);else window.AOPDialog.toast('Payment saved.');}finally{feePaymentBusy=false}}
async function deleteInvoice(id){if(await window.AOPDialog.confirm(aopUiText('Delete this invoice permanently?'))){db.invoices=db.invoices.filter(x=>x.id!==id);save();renderInvoices();renderDashboard()}}
function renderClients(){invoiceClientPicker?.refresh();$('clientRows').innerHTML=db.clients.map((c,i)=>`<tr><td>${esc(c.name)}</td><td>${esc(c.phone)}</td><td>${esc(c.caseNo)}</td><td>${esc(c.court)}</td><td><button class="btn gold" onclick="invoiceForClient(${i})">New Invoice</button> <button class="btn danger" onclick="deleteClient(${i})">Delete</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">No clients saved.</td></tr>'}
$('addClient').onclick=()=>{let name=$('cName').value.trim();if(!name){window.AOPDialog.alert('Client name required');return}db.clients.push({name,phone:$('cPhone').value,caseNo:$('cCase').value,court:$('cCourt').value,notes:$('cNotes').value});save();['cName','cPhone','cCase','cCourt','cNotes'].forEach(id=>$(id).value='');renderClients()};
function invoiceForClient(i){let c=db.clients[i];if(!c)return;resetForm();$('clientName').value=c.name;$('clientPhone').value=c.phone||'';$('feeMessageConsent').checked=false;$('caseNo').value=c.caseNo||'';$('court').value=c.court||'';showTab('newInvoice')}
async function deleteClient(i){const client=db.clients[i];if(!client)return;if(await window.AOPDialog.confirm(aopUiText('Delete this client?'))){const index=db.clients.indexOf(client);if(index<0)return;db.clients.splice(index,1);save();renderClients()}}
$('saveSettings').onclick=async()=>{if(!writable||failed){window.AOPDialog.alert('Cloud save unavailable. Download Backup before reloading.');return}const b=$('saveSettings');if(b.disabled)return;b.disabled=true;try{db.settings={...db.settings,name:$('setName').value,address:$('setAddress').value,contact:$('setContact').value,enroll:$('setEnroll').value,upi:$('setUpi').value};save();await queue;loadSettings();if(!failed)window.AOPDialog.toast('Office details saved.')}finally{b.disabled=false}};
$('backup').onclick=()=>{let blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='advocate-billing-backup.json';a.click();URL.revokeObjectURL(a.href)};
$('restoreFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{if(f.size>1000000)throw Error('Backup too large');let d=normalizedBackup(JSON.parse(await f.text()));if(!Array.isArray(d.invoices)||!Array.isArray(d.clients))throw Error();if(!await window.AOPDialog.confirm(aopUiText('Replace current data with this backup?'))){e.target.value='';return;}db=d;db.settings??={};save();resetForm();renderDashboard();renderClients();renderInvoices();window.AOPDialog.alert('Backup restored.')}catch{window.AOPDialog.alert('Invalid backup file.')}e.target.value=''};
$('clearAll').onclick=async()=>{if(await window.AOPDialog.confirm(aopUiText('All office data including invoices, clients, staff records and settings will be permanently deleted. Continue?'))&&await window.AOPDialog.confirm(aopUiText('Please confirm once more.'))){db={invoices:[],clients:[],settings:{},ecourtCases:[],dailyReceipts:[],officeExpenses:[],officeRegister:[],officeDocuments:[],invoiceSeq:{}};save();renderDashboard();renderClients();window.AOPDialog.alert('App data cleared.')}};
$('feeReceiptSave').onclick=feeSaveSettings;
function loadSettings(){let s=db.settings||{};updateBranding();feeLoadSettings();for(let [id,k] of [['setName','name'],['setAddress','address'],['setContact','contact'],['setEnroll','enroll'],['setUpi','upi']])$(id).value=s[k]||''}
window.addEventListener('afterprint',()=>document.body.classList.remove('print-invoice'));
const oldPrint=window.print.bind(window);window.print=()=>{document.body.classList.add('print-invoice');oldPrint()};

let ecPending=[];
function caseClientAlreadySaved(cnr,name){const key=String(name??'').trim().normalize('NFC').toLowerCase();return db.clients.some(c=>c.cnr===cnr&&String(c.name??'').trim().normalize('NFC').toLowerCase()===key)}
function parseEC(raw){let a=JSON.parse(raw.replace(/^\uFEFF/,''));for(let i=0;i<3&&typeof a==='string';i++)a=JSON.parse(a);if(!Array.isArray(a)||a.length>10000)throw Error('Invalid case list');return a.map(x=>typeof x==='string'?JSON.parse(x):x).filter(x=>x&&/^[A-Z0-9]{16}$/.test(x.cino));}
$('ecFile').onchange=async()=>{ecPending=[];$('ecRows').replaceChildren();$('ecSave').disabled=true;try{let f=$('ecFile').files[0];if(!f)return;if(f.size>5000000)throw Error('File too large');let seen=new Set();for(let x of parseEC(await f.text())){if(seen.has(x.cino))continue;seen.add(x.cino);const options=casePartyOptions(x).filter(o=>!caseClientAlreadySaved(x.cino,o.name));if(!options.length)continue;let row=document.createElement('div');row.style.cssText='padding:10px;border-bottom:1px solid #ddd';let label=document.createElement('p');label.textContent=caseSelectionLabel(x)+' | '+x.establishment_name;let sel=document.createElement('select');fillPartySelect(sel,options,'Skip / निवडा');row.append(label,sel);$('ecRows').append(row);ecPending.push({x,sel,options});}$('ecStatus').textContent=ecPending.length+' new cases. Choose your client for each.';$('ecSave').disabled=!ecPending.length;}catch(e){$('ecStatus').textContent='Import error: '+e.message;}};
$('ecSave').onclick=()=>{let n=0;for(let {x,sel,options} of ecPending){if(!sel.value)continue;let name=casePartyChoice(sel,options);if(!name||caseClientAlreadySaved(x.cino,name))continue;db.clients.push({name,phone:'',caseNo:String(x.type_name||'')+' '+x.reg_no+'/'+x.reg_year,court:String(x.establishment_name||''),cnr:x.cino,notes:'eCourts CNR: '+x.cino});n++;}if(n){save();renderClients();}$('ecStatus').textContent=n+' clients added. Cloud save follows existing sync process.';$('ecRows').replaceChildren();$('ecSave').disabled=true;ecPending=[];$('ecFile').value='';};


function caseDisposed(x){return !!x.date_of_decision&&x.date_of_decision!=='0000-00-00';}
let caseDateMode='all',caseVisibleLimit=24;
function renderLegacyCaseList(){let a=db.ecourtCases||[],q=$('caseQuery').value.toLowerCase(),f=$('caseFilter').value;let d=a.filter(caseDisposed).length;$('caseCounts').textContent='Total: '+a.length+' | Pending: '+(a.length-d)+' | Disposed: '+d;let rows=$('caseListRows');rows.replaceChildren();a.forEach((x,i)=>{let disposed=caseDisposed(x);let now=new Date(),day=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');if(caseDateMode==='stale'&&x.verifiedAt&&Date.now()-Date.parse(x.verifiedAt)<86400000)return;if(caseDateMode==='today'&&(disposed||x.date_next_list!==day))return;if(caseDateMode==='upcoming'&&(disposed||!x.date_next_list||x.date_next_list<day))return;if(f!=='all'&&f!==(disposed?'disposed':'pending'))return;if(![x.cino,x.type_name,x.reg_no,x.reg_year,caseParty(x,'p'),caseParty(x,'r'),x.establishment_name,x.lpetparty_name,x.lresparty_name].join(' ').toLowerCase().includes(q))return;let tr=document.createElement('tr');for(let v of [x.type_name+' '+x.reg_no+'/'+x.reg_year+' | '+x.cino,casePartyTitle(x),x.establishment_name,disposed?'—':x.date_next_list,(disposed?'Disposed: '+(x.disp_name||''):'Pending: '+(x.purpose_name||''))]){let td=document.createElement('td');td.textContent=v||'—';tr.append(td)}let td=document.createElement('td');let detail=document.createElement('button');detail.className='btn light';detail.textContent='Details / Edit';detail.onclick=()=>editLocalCase(x);td.append(detail);let live=document.createElement('button');live.className='btn light';live.textContent='Check Live';live.onclick=()=>{window.open('https://services.ecourts.gov.in/ecourtindia_v6/','_blank','noopener,noreferrer');navigator.clipboard?.writeText(x.cino).catch(()=>{});};td.append(live);let checked=document.createElement('small');checked.style.display='block';checked.textContent=x.verifiedAt?'Manually verified: '+new Date(x.verifiedAt).toLocaleString('en-IN'):'Not manually verified';td.append(checked);td.append(caseBillingPicker(x));tr.append(td);rows.append(tr)});}

const caseViews=[['caseAll','all','All dates'],['caseToday','today','Today’s saved hearings'],['caseUpcoming','upcoming','Upcoming saved hearings'],['casePast','past','Past saved dates — verify'],['caseNoDate','nodate','No saved hearing date'],['caseStale','stale','Needs manual verification']];
function caseValidDay(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)<'1900')return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
function splitLegacyPartyNames(value){if(window.AOPCaseSearch?.splitPartyNames)return window.AOPCaseSearch.splitPartyNames(value);if(Array.isArray(value))return value.filter(v=>typeof v==='string').map(v=>v.trim()).filter(Boolean);return typeof value==='string'?value.replace(/\s+(?=\d{1,3}[.)]\s+)/g,'\n').split(/[\n\r;,|~]+/).map(v=>v.replace(/^\s*\d{1,3}[.)]\s*/,'').trim()).filter(Boolean):[]}
function casePartyNames(x,side){if(window.AOPCaseSearch?.partyNames)return window.AOPCaseSearch.partyNames(x,side);const key=side==='p'?'petitionerNames':'respondentNames',raw=side==='p'?'petparty_name':'resparty_name',local=side==='p'?'lpetparty_name':'lresparty_name';if(Array.isArray(x?.[key]))return splitLegacyPartyNames(x[key]);const names=splitLegacyPartyNames(x?.[raw]);return names.length?names:splitLegacyPartyNames(x?.[local])}
function caseParty(x,side){return casePartyNames(x,side).join('; ')}
// Use one selectable option per person, with side and ordinal visible.
function casePartyOptions(x,side='all'){return [['p','Petitioner'],['r','Respondent']].filter(([code])=>side==='all'||side===code).flatMap(([code,label])=>casePartyNames(x,code).map((name,i)=>({value:code+':'+i,name,label:label+' '+(i+1)+' — '+name})))}
function fillPartySelect(select,options,placeholder){select.replaceChildren();const first=caseElem('option','',placeholder);first.value='';select.append(first);for(const item of options){const opt=caseElem('option','',item.label);opt.value=item.value;select.append(opt)}select.value=''}
function casePartyChoice(select,options){return options.find(x=>x.value===select.value)?.name||''}
function casePartyTitle(x){return window.AOPCaseSearch?.parties(x)||[caseParty(x,'p'),caseParty(x,'r')].filter(Boolean).join(' vs ')||'Parties not recorded'}
function caseSelectionLabel(x){return window.AOPCaseSearch?.label(x)||[casePartyTitle(x),caseTitle(x),x.cino].filter(Boolean).join(' · ')}
function caseTitle(x){return [x.type_name,[x.reg_no,x.reg_year].filter(Boolean).join('/')].filter(Boolean).join(' ')||'Case'}
function caseDateFormat(s){return caseValidDay(s)?new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(new Date(s+'T00:00:00Z')):'Not saved'}
function caseNeedsVerification(x,now=Date.now()){const t=Date.parse(x.verifiedAt);return !Number.isFinite(t)||t>now||now-t>=86400000}
function caseFiltered(a,{day,mode,status,query,sort,searchBy='party',now=Date.now()}){
 const words=String(query||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
 const filtered=a.map((x,i)=>({x,i,score:window.AOPCaseSearch?.score(x,query,searchBy)??-1})).filter(({x,score})=>{
  const disposed=caseDisposed(x),date=x.date_next_list,valid=caseValidDay(date);
  if(status!=='all'&&status!==(disposed?'disposed':'pending'))return false;
  if(mode==='today'&&(disposed||date!==day))return false;
  if(mode==='upcoming'&&(disposed||!valid||date<day))return false;
  if(mode==='past'&&(disposed||!valid||date>=day))return false;
  if(mode==='nodate'&&(disposed||valid))return false;
  if(mode==='stale'&&!caseNeedsVerification(x,now))return false;
  if(score>=0)return score>0;
  const hay=[x.cino,x.type_name,x.reg_no,x.reg_year,caseTitle(x),caseParty(x,'p'),caseParty(x,'r'),x.establishment_name,x.lpetparty_name,x.lresparty_name,x.purpose_name,x.court_no_desg_name].join(' ').toLowerCase();
  return words.every(w=>/^\d{1,3}$/.test(w)?hay.split(/\D+/).includes(w):hay.includes(w));
 });
 const collator=new Intl.Collator('en-IN',{numeric:true,sensitivity:'base'});
 const rank=x=>caseDisposed(x)?3:!caseValidDay(x.date_next_list)?2:x.date_next_list>=day?0:1;
 filtered.sort((a,b)=>{if(words.length&&a.score!==b.score)return b.score-a.score;if(sort==='recent')return b.i-a.i;if(sort==='case')return collator.compare(caseTitle(a.x),caseTitle(b.x))||a.i-b.i;if(sort==='party')return (window.AOPCaseSearch?.compare(a.x,b.x)??collator.compare(casePartyTitle(a.x),casePartyTitle(b.x)))||a.i-b.i;const ra=rank(a.x),rb=rank(b.x);return ra-rb||(ra===0?String(a.x.date_next_list).localeCompare(String(b.x.date_next_list)):ra===1?String(b.x.date_next_list).localeCompare(String(a.x.date_next_list)):0)||a.i-b.i;});
 return filtered.map(v=>v.x);
}
function aopUiLabel(el,text){el.dataset.aopUi=text;window.AOPL10n?.mark(el,text);return el}
function aopUiText(text){return window.AOPL10n?.text(text)||text}
function caseElem(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el}
// A private practice setting, never inferred from court data or party names.
const representedRoles=Object.freeze([['','Select side'],['petitioner','Petitioner'],['respondent','Respondent']]);
function representedRole(x){const role=x?.representedRole;return representedRoles.some(([v])=>v===role)?role:''}
function representedPartyNames(x){const values=Array.isArray(x?.representedPartyNames)?x.representedPartyNames:typeof x?.representedPartyName==='string'?[x.representedPartyName]:[];return [...new Set(values.filter(v=>typeof v==='string').map(v=>v.trim()).filter(Boolean))]}
function representedPartyName(x){return representedPartyNames(x).join('; ')}
function representedLabel(x){const role=representedRole(x);return role?representedRoles.find(([v])=>v===role)[1]:(x?.representedRole?'Needs selection':'Not set')}
function mergeImportedCase(previous,incoming){
 const merged={...incoming};
 delete merged.officeBoardV1;
 if(previous?.officeBoardV1)merged.officeBoardV1=previous.officeBoardV1;
 if(previous?.officeTimelineV1)merged.officeTimelineV1=previous.officeTimelineV1;
 // A court file may refresh court dates and parties, never the advocate's own choice.
 if(previous){merged.representedRole=previous.representedRole??'';merged.representedPartyNames=representedPartyNames(previous);merged.representedPartyName=representedPartyName(previous);if(Object.prototype.hasOwnProperty.call(previous,'note'))merged.note=previous.note;}
 // Keep the historical role on existing records; only an explicit new choice changes it.
 if(!previous)merged.representedRole=representedRole(merged);merged.representedPartyNames=representedPartyNames(merged);merged.representedPartyName=representedPartyName(merged);
 return merged;
}
function caseRepresentation(x){
 const wrap=caseElem('div','case-representation'+(representedRole(x)?' is-set':''));
 const names=representedPartyNames(x);
 wrap.append(caseElem('small','','Representing'),caseElem('strong','',representedLabel(x)));
 for(const name of names)wrap.append(caseElem('span','',name));return wrap
}
function caseField(label,value){const field=caseElem('div','case-field');field.append(caseElem('small','',label),caseElem('span','',value||'Not recorded'));return field}
function caseButton(label,cls,click){const b=aopUiLabel(caseElem('button','btn '+cls,label),label);b.type='button';b.onclick=click;return b}
function caseInvoice(x,name){resetForm();$('clientName').value=name||'';$('caseNo').value=caseTitle(x);$('court').value=x.establishment_name||'';showTab('newInvoice')}
function caseBillingPicker(x){
 const bill=caseElem('div','case-bill-actions'),options=casePartyOptions(x),select=caseElem('select','case-party-dropdown'),label=caseElem('label','','Select party for invoice'),action=caseButton('Create invoice','light',()=>{const name=casePartyChoice(select,options);if(name)caseInvoice(x,name)});
 label.append(select);fillPartySelect(select,options,'Select Petitioner or Respondent');action.disabled=true;select.onchange=()=>{action.disabled=!casePartyChoice(select,options)};bill.append(label,action);return bill;
}
function caseOfficial(x){
 const cnr=String(x.cino||'');
 if(cnr&&navigator.clipboard?.writeText)navigator.clipboard.writeText(cnr).then(()=>{$('caseMessage').textContent='CNR copied. Paste it into the official eCourts portal.'}).catch(()=>{$('caseMessage').textContent='Open eCourts and enter the CNR displayed on the case card.'});
 window.open('https://services.ecourts.gov.in/ecourtindia_v6/','_blank','noopener,noreferrer');
}
function caseCard(x,day){
 const disposed=caseDisposed(x),date=disposed?x.date_of_decision:x.date_next_list,valid=caseValidDay(date),card=caseElem('article','case-card'),head=caseElem('div','case-card-top'),title=caseElem('div','case-card-title');title.append(caseElem('h3','',casePartyTitle(x)),caseElem('span','case-number-secondary',caseTitle(x)),caseElem('span','case-cnr','CNR: '+(x.cino||'Not recorded')));head.append(title,caseElem('span','case-status'+(disposed?' is-disposed':''),disposed?'Disposed':'Pending'));
 const timing=caseElem('div','case-hearing'+(!disposed&&valid&&date===day?' is-today':!disposed&&valid&&date<day?' is-past':'')),tile=caseElem('div','case-date-tile'),timeText=caseElem('div','case-hearing-text');
 if(valid){const dt=new Date(date+'T00:00:00Z');tile.append(caseElem('strong','',String(dt.getUTCDate()).padStart(2,'0')),caseElem('span','',new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',month:'short'}).format(dt)));}else{tile.append(caseElem('strong','','—'),caseElem('span','','No date'))}
 timeText.append(caseElem('small','',disposed?'Disposal date / निकाल तारीख':'Next saved hearing / पुढील तारीख'),caseElem('strong','',caseDateFormat(date)));
 const note=disposed?'Saved disposal record':!valid?'Add or verify the next hearing date':date===day?'Today · verify with court':date<day?'Past saved date · check next date':'Saved date · verify with court';
 timeText.append(caseElem('span','case-date-note',note));timing.append(tile,timeText);
 
 const meta=caseElem('div','case-meta');meta.append(caseField('Court / न्यायालय',x.establishment_name),caseField(disposed?'Result / निकाल':'Stage / टप्पा',disposed?x.disp_name:x.purpose_name));
 const verified=Number.isFinite(Date.parse(x.verifiedAt)),checked=caseElem('div','case-verify',verified?'Manually verified: '+new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(x.verifiedAt))+(caseNeedsVerification(x)?' · verify again':''):'Not manually verified');
 const actions=caseElem('div','case-actions');actions.append(caseButton(writable?'Details / Edit':'Details','gold',()=>editLocalCase(x)),caseButton('Check eCourts','light',()=>caseOfficial(x)));
 if(x.cino&&window.AOPLegalTools?.openFile&&cloud.permission==='owner')actions.append(caseButton('Case file / केस फाईल','light',()=>window.AOPLegalTools.openFile(x)));
 const billing=caseElem('details','case-billing'),summary=caseElem('summary','','Create fee invoice');
 billing.append(summary,caseBillingPicker(x));card.append(head,caseRepresentation(x),timing,meta,checked,v6CaseTimeline(x),actions,billing);return card;
}
function caseSetFilter(mode,status){window.AOPPremium?.openList();caseDateMode=mode;if(status!==undefined)$('caseFilter').value=status;caseVisibleLimit=24;renderCaseList()}
function caseClearFilters(){caseDateMode='all';$('caseQuery').value='';$('caseFilter').value='all';$('caseSort').value='party';if($('caseSearchBy')){$('caseSearchBy').value='party';updateCaseSearchMode()}caseVisibleLimit=24;renderCaseList()}
function renderCardCaseList(){
 const a=db.ecourtCases||[],day=today(),pending=a.filter(x=>!caseDisposed(x)),status=$('caseFilter').value;
 $('caseTotalCount').textContent=String(a.length);$('casePendingCount').textContent=String(pending.length);$('caseTodayCount').textContent=String(pending.filter(x=>x.date_next_list===day).length);$('caseDisposedCount').textContent=String(a.length-pending.length);
 for(const [id,active] of [['caseMetricAll',status==='all'&&caseDateMode==='all'],['caseMetricPending',status==='pending'&&caseDateMode==='all'],['caseMetricToday',status==='all'&&caseDateMode==='today'],['caseMetricDisposed',status==='disposed'&&caseDateMode==='all']])$(id).setAttribute('aria-pressed',String(active));
 for(const [id,mode] of caseViews)$(id).setAttribute('aria-pressed',String(caseDateMode===mode));
 $('caseDateMode').textContent=caseViews.find(v=>v[1]===caseDateMode)?.[2]||'All dates';
 const list=caseFiltered(a,{day,mode:caseDateMode,status,query:$('caseQuery').value,sort:$('caseSort').value,searchBy:$('caseSearchBy')?.value||'all'}),rows=$('caseListRows');rows.replaceChildren();
 $('caseCounts').textContent=(list.length?('Showing '+Math.min(caseVisibleLimit,list.length)+' of '+list.length):'0 matching cases')+' · '+a.length+' saved total';
 if(!list.length)rows.append(caseElem('div','case-empty',a.length?'No cases match these filters. Clear filters to see all saved cases.':'No cases saved yet. Add a case or import your eCourts list.'));
 for(const x of list.slice(0,caseVisibleLimit))rows.append(caseCard(x,day));
 $('caseLoadMore').hidden=list.length<=caseVisibleLimit;$('caseLoadMore').textContent='Show '+Math.min(24,Math.max(0,list.length-caseVisibleLimit))+' more cases';
}
function renderCaseList(){if($('caseSort'))renderCardCaseList();else renderLegacyCaseList()}
function updateCaseSearchMode(){const mode=$('caseSearchBy')?.value||'all',q=$('caseQuery'),label=$('caseQueryLabel');if(!q||!label)return;const m=mode==='party'?['Party Name / पक्षकाराचे नाव','Applicant or respondent name / पक्षकाराचे नाव']:mode==='reference'?['CNR / Case Number','Enter CNR or case number']:['All case details / शोधा','Party name, case number, court or stage'];label.textContent=m[0];aopUiLabel(label,m[0]);q.placeholder=m[1];}
if($('caseSearchBy')){$('caseSearchBy').onchange=()=>{updateCaseSearchMode();caseVisibleLimit=24;renderCaseList()};updateCaseSearchMode()}

$('caseQuery').oninput=()=>{caseVisibleLimit=24;renderCaseList()};$('caseFilter').onchange=()=>{caseVisibleLimit=24;renderCaseList()};
if($('caseSort')){
 $('caseSort').onchange=()=>{caseVisibleLimit=24;renderCaseList()};$('caseClear').onclick=caseClearFilters;$('caseLoadMore').onclick=()=>{caseVisibleLimit+=24;renderCaseList()};
 for(const [id,mode,status] of [['caseMetricAll','all','all'],['caseMetricPending','all','pending'],['caseMetricToday','today','all'],['caseMetricDisposed','all','disposed']])$(id).onclick=()=>caseSetFilter(mode,status);
 for(const [id,mode] of caseViews)$(id).onclick=()=>caseSetFilter(mode);
}
$('caseFile').onchange=async()=>{try{let f=$('caseFile').files[0];if(!f)return;let a=parseEC(await f.text());let m=new Map((db.ecourtCases||[]).map(x=>[x.cino,x]));let old=m.size;for(let x of a)m.set(x.cino,mergeImportedCase(m.get(x.cino),x));db.ecourtCases=[...m.values()];save();renderCaseList();$('caseMessage').textContent=(m.size-old)+' new cases; '+a.length+' records processed. Cloud sync follows existing save process.';}catch(e){$('caseMessage').textContent='Import error: '+e.message;}finally{$('caseFile').value='';}};


// Android receives ONLY the user's consented, explicitly chosen My Cases
// document. The browser version continues to support ordinary file import.
const COURT_EXPORT_MAX=5_000_000,COURT_EXPORT_B64_MAX=Math.ceil(COURT_EXPORT_MAX/3)*4;
let courtNativeTransfer=null,courtNativeConnected=false;
function courtImportOwner(){return !failed&&writable&&window.aopOfficeReady===true&&!document.body.classList.contains('locked')&&typeof cloud.userId==='string'?cloud.userId:null}
window.aopCourtImportContext=courtImportOwner;
function deviceLinkStatus(owner,connected,message){
 if(owner!==courtImportOwner())return false;
 courtNativeConnected=!!connected;
 const panel=$('courtDeviceLink');if(!panel)return false;panel.hidden=false;
 $('courtDeviceSync').setAttribute('aria-disabled',String(!courtNativeConnected));$('courtDeviceDisconnect').setAttribute('aria-disabled',String(!courtNativeConnected));
 $('courtDeviceStatus').textContent=String(message||'Not connected').slice(0,240);return true;
}
window.aopCourtImportNativeStatus=deviceLinkStatus;
for(const id of ['courtDeviceConnect','courtDeviceSync','courtDeviceDisconnect'])if($(id))$(id).onclick=e=>{if(!courtImportOwner()||$(id).getAttribute('aria-disabled')==='true')e.preventDefault()};
function cleanExportCase(x){
 // Import court metadata only, never overwrite office-specific notes, representation,
 // verification timestamps, invoices, or user records from a foreign export.
 const y={cino:x.cino};
 for(const key of ['petparty_name','resparty_name','lpetparty_name','lresparty_name','type_name','reg_no','reg_year','establishment_name','court_no_desg_name','purpose_name','disp_name','fil_no','fil_year','date_of_filing','date_of_registration','case_status']){
  const v=x[key];if(typeof v==='string'&&v.length<=50000)y[key]=v;else if(typeof v==='number'&&Number.isFinite(v))y[key]=String(v);else if(/party_name$/.test(key)&&Array.isArray(v)&&v.length<=5000&&v.every(n=>typeof n==='string'&&n.length<=2000))y[key]=v.slice();
 }
 for(const key of ['date_next_list','date_of_decision'])if(caseValidDay(x[key]))y[key]=x[key];
 for(const key of ['petitionerNames','respondentNames'])if(Array.isArray(x[key])&&x[key].length<=5000&&x[key].every(n=>typeof n==='string'&&n.length<=2000))y[key]=x[key].slice();
 return y
}
window.aopCourtImportBegin=(owner,token)=>{
 if(owner!==courtImportOwner()||!/^[-a-zA-Z0-9]{8,80}$/.test(token)||document.querySelector('dialog[open]'))return false;
 courtNativeTransfer={owner,token,chunks:[],length:0,state:'receiving'};return true;
};
window.aopCourtImportChunk=(owner,token,chunk)=>{
 const t=courtNativeTransfer;
 if(owner!==courtImportOwner()||!t||t.owner!==owner||t.token!==token||t.state!=='receiving'||typeof chunk!=='string'||chunk.length>65536||t.length+chunk.length>COURT_EXPORT_B64_MAX)return false;
 t.chunks.push(chunk);t.length+=chunk.length;return true;
};
window.aopCourtImportFinish=(owner,token)=>{
 const t=courtNativeTransfer;if(owner!==courtImportOwner()||!t||t.token!==token||t.state!=='receiving')return false;
 t.state='saving';(async()=>{
  try{
   const bytes=Uint8Array.from(atob(t.chunks.join('')),c=>c.charCodeAt(0));t.chunks=[];
   if(bytes.length>COURT_EXPORT_MAX)throw Error('Export file too large.');
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes),rows=parseEC(raw);
   if(!rows.length&&raw.trim()!=='[]')throw Error('No valid eCourts case records found.');
   // Reconcile dates only from the selected export, and keep independent new-case import.
   await queue;if(owner!==courtImportOwner()||document.querySelector('dialog[open]'))throw Error('Office account changed or editor is open. Sync again after closing it.');
   const old=db.ecourtCases||[],seen=new Set(old.map(x=>x.cino));const items=[];
   const result=window.AOPFreeCourtSync.merge(old,rows,today());const ambiguous=new Set(result.ambiguous);
   for(const x of rows){if(seen.has(x.cino)||ambiguous.has(x.cino)||!(/^[A-Z]{4}[0-9]{12}$/.test(x.cino)))continue;seen.add(x.cino);items.push(cleanExportCase(x))}
   if(items.length||result.updated){
    const next=[...result.cases,...items];if(JSON.stringify({...db,ecourtCases:next}).length>1900000)throw Error('Office storage limit. Download a backup before adding more cases.');
    db.ecourtCases=next;save();await queue;if(failed)throw Error('Cloud save failed. Export backup before reloading.');
    renderCaseList();renderDashboard();
   }
   t.state='success';t.message=items.length+' new case(s); '+result.updated+' hearing date(s) updated from export; '+result.skipped+' existing case(s) unchanged. No API credits used.';
  }catch(e){t.state='error';t.message=String(e?.message||'Import failed.').slice(0,240)}
  finally{t.chunks=[];if(owner===courtImportOwner())deviceLinkStatus(owner,true,t.message)}
 })();return true;
};

// Explicit date-only browser import from a refreshed eCourts export. Never polls the court.
if($('freeCourtDateFile'))$('freeCourtDateFile').onchange=async()=>{
 const input=$('freeCourtDateFile'),status=$('freeCourtDateStatus'),owner=courtImportOwner(),f=input.files[0];if(!f)return;
 input.disabled=true;
 try{
  if(!owner)throw Error('A writable signed-in office is required.');
  if(f.size>COURT_EXPORT_MAX)throw Error('Export file too large.');
  const raw=await f.text(),rows=parseEC(raw);if(!rows.length&&raw.trim()!=='[]')throw Error('No valid eCourts case records found.');
  await queue;if(owner!==courtImportOwner()||document.querySelector('dialog[open]'))throw Error('Close the case editor and try again.');
  const result=window.AOPFreeCourtSync.merge(db.ecourtCases||[],rows,today());
  if(result.updated){
   if(JSON.stringify({...db,ecourtCases:result.cases}).length>1900000)throw Error('Office storage limit. Download a backup before syncing.');
   db.ecourtCases=result.cases;save();await queue;if(failed)throw Error('Cloud save failed. Export backup before reloading.');
   renderCaseList();renderDashboard();
  }
  status.textContent=result.updated+' hearing date(s) updated; '+result.skipped+' matched case(s) unchanged. No API credits used.';
 }catch(e){status.textContent='Date sync error: '+String(e?.message||'Unable to sync.').slice(0,180);}
 finally{input.value='';input.disabled=false}
};

window.aopCourtImportResult=(owner,token)=>{
 const t=courtNativeTransfer;if(owner!==courtImportOwner()||!t||t.token!==token)return 'error';
 return t.state;
};


function editLocalCase(x){
 const existing=!!x,v=x?{...x}:{},dlg=document.createElement('dialog');dlg.className='case-editor-v3';dlg.setAttribute('aria-labelledby','caseEditorTitle');
 // Keep the previous shell's sizing if it was cached before the new styles arrived.
 if(!$('caseSort'))dlg.style.cssText='max-width:650px;width:92%;max-height:85vh;overflow:auto;border:1px solid #aaa;border-radius:12px;padding:20px';
 const head=caseElem('div','case-editor-head'),heading=caseElem('h2','',existing?casePartyTitle(x):'Add case / नवीन प्रकरण');heading.id='caseEditorTitle';if(!existing)aopUiLabel(heading,'Add case / नवीन प्रकरण');const close=caseButton('Close','light',async()=>{if(!busy&&(!dirty||await window.AOPDialog.confirm(aopUiText('Close without saving case changes?')))&&!busy&&dlg.open)dlg.close()});head.append(heading,close);dlg.append(head);
 const body=caseElem('div','case-editor-body'),inputs={};let busy=false,dirty=false;
 const groups=[
 ['Parties',[['petparty_name','Petitioners (one name per line)'],['resparty_name','Respondents (one name per line)']]],
 ['Advocate representation',[['representedRole','Representing'],['representedPartyName','Represented parties (select one or more)']]],
 ['Case identification / प्रकरण क्रमांक',[['type_name','Case type'],['reg_no','Registration no.'],['reg_year','Year'],['cino','CNR']]],
 ['Court and hearing / न्यायालय व तारीख',[['establishment_name','Court / न्यायालय'],['court_no_desg_name','Judge / Court no.'],['date_next_list','Next hearing / पुढील तारीख'],['purpose_name','Stage / टप्पा']]],
 ['Disposal and notes / निकाल व नोंदी',[['date_of_decision','Disposal date'],['disp_name','Disposal result'],['note','Private notes / नोंदी']]]];
 for(const [name,fields] of groups){const section=caseElem('section','case-editor-section'),grid=caseElem('div','case-editor-grid');section.append(aopUiLabel(caseElem('h3','',name),name));for(const [k,label] of fields){const div=caseElem('div','field'+(['cino','establishment_name','note','representedRole','representedPartyName','petparty_name','resparty_name'].includes(k)?' case-editor-wide':'')),l=aopUiLabel(caseElem('label','',label),label),inp=document.createElement(['representedRole','representedPartyName'].includes(k)?'select':['note','petparty_name','resparty_name'].includes(k)?'textarea':'input');inp.id='caseEditorField-'+k;l.htmlFor=inp.id;if(k==='representedRole'){for(const [value,label] of representedRoles){const opt=caseElem('option','',label);opt.value=value;opt.disabled=!value;inp.append(opt)}inp.value=representedRole(v);if(!writable)inp.disabled=true;}else if(k==='representedPartyName'){inp.className='case-party-dropdown';}else if(k==='petparty_name'||k==='resparty_name'){inp.value=casePartyNames(v,k==='petparty_name'?'p':'r').join('\n');inp.rows=3;inp.dataset.initial=inp.value;inp.placeholder='Enter one full name per line';}else inp.value=v[k]??'';if(k.startsWith('date_')){inp.type='date';inp.value=caseValidDay(v[k])?v[k]:'';}if(k==='cino'){inp.maxLength=16;inp.autocomplete='off';inp.placeholder='16-character CNR';if(existing)inp.readOnly=true;}if(k==='reg_year')inp.inputMode='numeric';if(!writable)inp.readOnly=true;div.append(l,inp);grid.append(div);inputs[k]=inp;}section.append(grid);body.append(section);}
 // Every line is a named party; multi-select via a native dropdown and removable chips.
 const roleSelect=inputs.representedRole,partySelect=inputs.representedPartyName;
 const selectedWrap=caseElem('div','case-selected-parties'),partyHint=aopUiLabel(caseElem('small','case-party-help','Select a name from the chosen side to add another represented party.'),'Select a name from the chosen side to add another represented party.');
 partySelect.parentNode.append(partyHint,selectedWrap);
 let selectedNames=representedPartyNames(v),lastRole=roleSelect.value;
 const editedNames=k=>inputs[k].value.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);
 const editedParties=()=>({petitionerNames:editedNames('petparty_name'),respondentNames:editedNames('resparty_name')});
 function refreshRepresented(){
  const side=roleSelect.value==='petitioner'?'p':roleSelect.value==='respondent'?'r':'',options=side?casePartyOptions(editedParties(),side):[];
  fillPartySelect(partySelect,options.filter(o=>!selectedNames.includes(o.name)),side?'Select a party':'Choose Representing first');
  partySelect.disabled=!writable||!side||!options.some(o=>!selectedNames.includes(o.name));
  selectedWrap.replaceChildren();
  for(const name of selectedNames){const chip=caseElem('div','case-selected-party'),label=caseElem('span','',name+(side&&!options.some(o=>o.name===name)?' (previously saved)':''));chip.append(label);if(writable){const remove=caseButton('Remove','light',()=>{selectedNames=selectedNames.filter(n=>n!==name);dirty=true;refreshRepresented()});remove.setAttribute('aria-label','Remove '+name);chip.append(remove)}selectedWrap.append(chip)}
  return options
 }
 roleSelect.onchange=()=>{if(roleSelect.value!==lastRole){selectedNames=[];lastRole=roleSelect.value;dirty=true}refreshRepresented()};
 partySelect.onchange=()=>{const options=casePartyOptions(editedParties(),roleSelect.value==='petitioner'?'p':'r'),name=casePartyChoice(partySelect,options);if(name&&roleSelect.value&&!selectedNames.includes(name)){selectedNames.push(name);dirty=true}refreshRepresented()};
 for(const key of ['petparty_name','resparty_name'])inputs[key].addEventListener('input',refreshRepresented);
 refreshRepresented();
 const verify=caseElem('label','case-editor-check'),tick=document.createElement('input');tick.type='checkbox';tick.disabled=!writable;verify.append(tick,document.createTextNode('I checked these details on the official eCourts portal today.'));body.append(verify);if(existing)body.append(v6CaseTimeline(x));dlg.append(body);
 body.addEventListener('input',()=>{dirty=true});body.addEventListener('change',()=>{dirty=true});const message=caseElem('p','case-editor-message');message.setAttribute('role','status');dlg.append(message);
 const foot=caseElem('div','case-editor-footer'),cancel=caseButton('Cancel','light',()=>close.click()),saveBtn=caseButton('Save Case','gold',async()=>{
  if(busy||!writable)return;if(failed){message.textContent='Cloud save unavailable. Download Backup before reloading.';return}
  for(const [k,inp] of Object.entries(inputs)){// Preserve a legacy invalid date unless the user actually changes it.
   if(k.startsWith('date_')&&existing&&!caseValidDay(x[k])&&!inp.value&&!inp.dataset.edited)continue;
   if(k==='representedRole'&&!inp.value&&existing)continue;
   if(k==='representedPartyName')continue;
   if(k==='petparty_name'||k==='resparty_name'){
    // Never rewrite an untouched legacy court name string. Explicit edits store
    // each full line as a separate name and retain compatibility text.
    if(existing&&inp.value===inp.dataset.initial)continue;
    const names=editedNames(k),key=k==='petparty_name'?'petitionerNames':'respondentNames';v[key]=names;v[k]=names.join('; ');continue
   }
   v[k]=inp.value.trim();
  }
  if(!existing||representedRole(v))v.representedRole=representedRole(v);v.representedPartyNames=[...selectedNames];v.representedPartyName=representedPartyName(v);
  v.cino=String(v.cino||'').toUpperCase();if(!/^[A-Z0-9]{16}$/.test(v.cino)){message.textContent='Enter a valid 16-character CNR.';inputs.cino.focus();return}
  const a=db.ecourtCases||[];if(!existing&&a.some(y=>y.cino===v.cino)){message.textContent='This CNR already exists.';return}if(existing&&!a.some(y=>y.cino===v.cino)){message.textContent='This case is no longer available. Close and refresh.';return}
  if(tick.checked)v.verifiedAt=new Date().toISOString();v6RecordCaseChange(x,v);
  busy=true;close.disabled=cancel.disabled=saveBtn.disabled=true;message.textContent='Saving…';db.ecourtCases=existing?a.map(y=>y.cino===v.cino?v:y):[...a,v];save();await queue;busy=false;close.disabled=cancel.disabled=false;
  renderCaseList();if(failed){message.textContent='Cloud save failed. Changes are in this session only. Download Backup before reloading.';return}saveBtn.disabled=false;dlg.close();$('caseMessage').textContent='Case saved / प्रकरण जतन झाले.';
 });
 for(const k of ['date_next_list','date_of_decision'])inputs[k].addEventListener('input',()=>{inputs[k].dataset.edited='1'});
 if(writable)foot.append(cancel,saveBtn);else foot.append(cancel);dlg.append(foot);
 if(existing&&window.AOPCaseDocuments){
  const nav=caseElem('div','cd-tabs'),history=caseElem('section','case-editor-body'),docs=caseElem('section','case-editor-body cd-panel'),fees=caseElem('section','case-editor-body'),timeline=body.querySelector('.v6-case-timeline');
  if(timeline){timeline.open=true;history.append(timeline)}
  const picker=caseBillingPicker(x),billAction=picker.querySelector('button'),billClick=billAction?.onclick;
  if(billAction&&billClick)billAction.onclick=async()=>{if(busy||billAction.disabled)return;if(dirty&&!await window.AOPDialog.confirm('Close without saving case changes?'))return;dlg.close();billClick()};
  fees.append(caseElem('h3','','Case Fees / फी'),picker);
  const panels={details:body,history,documents:docs,fees},buttons={};let documentsMounted=false;
  function selectTab(key){for(const [id,panel] of Object.entries(panels)){const active=id===key;panel.style.display=active?'':'none';buttons[id]?.setAttribute('aria-pressed',String(active))}foot.style.display=key==='details'?'':'none';if(key==='documents'&&!documentsMounted){documentsMounted=true;window.AOPCaseDocuments.mount(docs,x,()=>writable&&!failed&&!busy)}}
  for(const [key,label] of [['details','Details'],['history','History'],['documents','Documents / कागदपत्रे'],['fees','Fees']]){const b=caseButton(label,'light',()=>selectTab(key));buttons[key]=b;nav.append(b)}
  dlg.insertBefore(nav,body);dlg.insertBefore(history,foot);dlg.insertBefore(docs,foot);dlg.insertBefore(fees,foot);selectTab('details');
 }
 dlg.addEventListener('cancel',e=>{e.preventDefault();close.click()});dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();
}
$('caseAdd').onclick=()=>editLocalCase(null);
$('caseExport').onclick=()=>{let b=new Blob([JSON.stringify((db.ecourtCases||[]).map(x=>JSON.stringify(x)))],{type:'text/plain'});let u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='myCases.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
if(!$('caseSort')){
for(let [id,mode,label] of [['caseToday','today','Today'],['caseUpcoming','upcoming','Upcoming'],['caseAll','all','All dates']])$(id).onclick=()=>{caseDateMode=mode;$('caseDateMode').textContent=label;renderCaseList();};

$('caseStale').onclick=()=>{caseDateMode='stale';$('caseDateMode').textContent='Needs manual verification (24 hours)';renderCaseList();};

}

function proDownload(name,data,type){let u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}


// Support an older cached office shell during the upgrade. Current shells use Wallet v3.
let walletRender;
function cashRender(){return walletRender?.()}
if(document.getElementById('walletPeriod')){(()=>{
// Category IDs are stable. Each entry also retains its original label for older backups.
const walletDefaults={
 income:[
 ['Professional fees','वकील फी'],['Consultation fees','सल्ला फी'],['Advance fees','आगाऊ फी'],['Drafting fees','मसुदा फी'],['Legal notice fees','नोटीस फी'],['Documentation fees','दस्तऐवज फी'],['Court expense advance','कोर्ट खर्चासाठी आगाऊ रक्कम'],['Expense reimbursement','खर्चाची परतफेड'],['Own funds','स्वतःची जमा','contribution'],['Other receipt','इतर जमा']
 ],
 expense:[
 ['Court fees','कोर्ट फी'],['Stamp duty','मुद्रांक शुल्क'],['Advocate fees','इतर वकील फी'],['Clerk charges','क्लार्क खर्च'],['Travel expenses','प्रवास खर्च'],['Petrol / Diesel','इंधन खर्च'],['Printing / Xerox','प्रिंट व झेरॉक्स'],['Notary charges','नोटरी खर्च'],['Post / Courier','पोस्ट व कुरिअर'],['Certified copy','प्रमाणित प्रत खर्च'],['Office rent','कार्यालय भाडे'],['Staff salary','कर्मचारी पगार'],['Electricity bill','वीज बिल'],['Mobile / Internet','मोबाइल व इंटरनेट'],['Stationery','कार्यालयीन साहित्य'],['Personal withdrawal','वैयक्तिक पैसे काढणे','withdrawal'],['Other expense','इतर खर्च']
 ]
};
const categoryKey=s=>String(s).normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
function categoryList(kind){
 const custom=db.walletCategoriesV1||[];
 return walletDefaults[kind].map(([name,mr,movement])=>({id:kind+':'+name,name,mr,movement,kind}))
  .concat(custom.filter(c=>c.kind===kind));
}
function categoryFor(entry,kind){
 const list=categoryList(kind);
 if(entry.walletCategoryId)return list.find(c=>c.id===entry.walletCategoryId);
 const alias=kind==='expense'?{travel:'Travel expenses',rent:'Office rent',salary:'Staff salary',other:'Other expense'}:{other:'Other receipt'};
 const key=categoryKey(entry.category||'Other');
 return list.find(c=>!c.movement&&categoryKey(c.name)===categoryKey(Object.prototype.hasOwnProperty.call(alias,key)?alias[key]:key));
}
function walletCategoryLabel(x){
 if(x.audit)return x.kind==='contribution'?'Own funds':x.category;
 return categoryFor(x,x.kind)?.name||x.category||'Other';
}
function categorySelect(prefix,entry){
 const kind=$(prefix+'Type').value,select=$(prefix+'Category'),selected=entry&&categoryFor(entry,kind);
 select.replaceChildren();
 for(const c of categoryList(kind)){
  if(c.archived&&c.id!==selected?.id||prefix==='cashEdit'&&c.movement)continue;
  select.add(new Option(c.name+(c.mr?' / '+c.mr:'')+(c.archived?' · archived':''),c.id));
 }
 if(entry&&!selected)select.add(new Option((entry.category||'Other')+' · previous','legacy'));
 select.value=entry?(selected?.id||'legacy'):select.options[0].value;
 categoryAppearance(prefix);
}
function selectedCategory(prefix){
 return categoryList($(prefix+'Type').value).find(c=>c.id===$(prefix+'Category').value);
}
function categoryAppearance(prefix){
 const income=$(prefix+'Type').value==='income',movement=selectedCategory(prefix)?.movement;
 const panel=$(prefix==='cash'?'walletEntryForm':'cashEditForm');
 panel.dataset.flow=income?'income':'expense';
 if(prefix==='cash'){
  $('cashAdd').textContent=income?'Save receipt / जमा जतन करा':'Save expense / खर्च जतन करा';
  panel.querySelector('h3').textContent=income?'Add receipt / जमा रक्कम':'Add expense / खर्च नोंद';
  $('walletOwnerNote').hidden=!movement;
  for(const id of ['cashCase','cashClient'])$(id).disabled=!!movement;
  $('categoryManager').open=false;
 }
}
function caseOptions(){
 const map=new Map();
 for(const x of db.ecourtCases||[]){
  const id=String(x.cino||'').toUpperCase();if(!id)continue;
  map.set(id,map.has(id)?null:casePartyTitle(x)+' · '+id);
 }
 return [...map].filter(([,title])=>title);
}
function linkedCase(entry,kind){
 if(!entry)return '';
 if(kind==='income')return entry.courtBoardRef||'';
 if(!entry.p3ExpenseId)return '';
 const links=db.legalWorkspaceV1?.financeLinks;
 if(!Array.isArray(links))return '';
 return links.find(l=>Array.isArray(l?.items)&&l.items.includes('expense:'+entry.p3ExpenseId))?.id||'';
}
function fillWalletLinks(prefix,client,ref){
 const clients=new Set((db.clients||[]).map(x=>x.name).filter(Boolean));
 const choices=[...clients].map(name=>[name,name]);
 for(const [suffix,options,value,title] of [['Client',choices,client,'Select client / पक्षकार'],['Case',caseOptions(),ref,'Select case / प्रकरण']]){
  const sel=$(prefix+suffix);
  sel.replaceChildren(new Option(title,''));
  for(const [id,label] of options)sel.add(new Option(label,id));
  if(value&&!options.some(([id])=>id===value))sel.add(new Option(value+' · saved',value));
  sel.value=value||'';
 }
}
// Construct links before mutating the ledger. Reuse the Case P&L mapping, never copy amounts.
function walletLinkPatch(old,oldKind,next,kind,ref){
 const prior=linkedCase(old,oldKind);
 if(ref&&ref!==prior&&!caseOptions().some(([id])=>id===ref))throw Error('Select a unique saved case.');
 if((ref||prior)&&cloud.permission!=='owner')throw Error('Only the owner can change case links.');
 if(next){
  if(ref)next.courtBoardRef=ref;else delete next.courtBoardRef;
  if(kind==='income')delete next.p3ExpenseId;
 }
 const oldId=oldKind==='expense'&&old?.p3ExpenseId;
 if(!oldId&&!(kind==='expense'&&ref))return;
 const workspace=db.legalWorkspaceV1??{},links=workspace.financeLinks??[];
 if(typeof workspace!=='object'||Array.isArray(workspace))throw Error('Check legal workspace before editing.');
 if(!Array.isArray(links)||links.some(l=>!l||!Array.isArray(l.items))||
    oldId&&db.officeExpenses.filter(x=>x.p3ExpenseId===oldId).length!==1)
    throw Error('Check existing case links before saving.');
 const key=oldId?'expense:'+oldId:null;
 if(key&&links.flatMap(l=>l.items).filter(k=>k===key).length>1)throw Error('Duplicate expense link. Review Case P&L.');
 if(oldId&&next&&kind==='expense'&&prior===ref)return;
 const result=[];
 for(const l of links){
  if(!key||!l.items.includes(key)){result.push(l);continue}
  const items=l.items.filter(k=>k!==key);if(items.length)result.push({...l,items});
 }
 if(next&&kind==='expense'&&ref){
  if(result.filter(l=>l.id===ref).length>1)throw Error('Duplicate case link.');
  next.p3ExpenseId=oldId||crypto.randomUUID();
  const link=result.find(l=>l.id===ref);
  if(link)result[result.indexOf(link)]={...link,items:[...link.items,'expense:'+next.p3ExpenseId]};
  else result.push({id:ref,items:['expense:'+next.p3ExpenseId]});
  if(result.length>250)throw Error('Case link limit reached.');
 }
 return {...workspace,financeLinks:result};
}
function prepareWalletEntry(prefix,entry,oldKind,date,description,amount){
 const kind=$(prefix+'Type').value,cat=selectedCategory(prefix);
 if(!cat&&(!entry||kind!==oldKind||$(prefix+'Category').value!=='legacy'))throw Error('Select a category.');
 const next={...entry,date,description,amount,account:$(prefix+'Account').value};
 if(cat&&!(entry&&kind===oldKind&&categoryFor(entry,kind)?.id===cat.id)){
  next.category=cat.name;next.walletCategoryId=cat.id;
 }
 const client=$(prefix+'Client').value;
 if(client)next.walletClient=client;else delete next.walletClient;
 const patch=walletLinkPatch(entry,oldKind,next,kind,$(prefix+'Case').value);
 if(patch)db.legalWorkspaceV1=patch;
 return next;
}
function categoryReport(month){
 const node=$('walletBreakdown');node.replaceChildren();
 for(const [kind,title,color] of [['income','Receipts / जमा','#078160'],['expense','Expenses / खर्च','#bc4147'],['capital','Personal funds / वैयक्तिक निधी','#ab7b24']]){
  const totals=new Map();
  for(const x of month){
   if(kind==='capital'?!['contribution','withdrawal'].includes(x.kind):x.kind!==kind)continue;
   const name=walletCategoryLabel(x);
   totals.set(name,(totals.get(name)||0)+Math.round(x.amount*100));
  }
  const heading=document.createElement('h4');heading.textContent=title;node.append(heading);
  if(!totals.size){node.append('—');continue}
  const max=Math.max(...totals.values(),1);
  for(const [name,cents] of [...totals].sort((a,b)=>b[1]-a[1])){
   const row=document.createElement('div'),label=document.createElement('div'),n=document.createElement('span'),v=document.createElement('span');
   row.className='wallet-break-row';label.className='wallet-break-label';n.textContent=name;v.textContent=money(cents/100);label.append(n,v);row.append(label,walletMeter(cents,max,color));node.append(row);
  }
 }
}
function refreshCategories(){
 const select=$('categoryCustom'),kind=$('cashType').value;
 select.replaceChildren(new Option('+ Add custom category / नवीन प्रकार',''));
 for(const c of db.walletCategoriesV1||[])if(c.kind===kind)select.add(new Option(c.name+(c.archived?' · deleted':''),c.id));
 select.onchange();
}
let categoryOwner;
function categorySetup(){
 categoryOwner=db;
 $('categoryCustom').onchange=()=>{
  const c=(db.walletCategoriesV1||[]).find(c=>c.id===$('categoryCustom').value);
  $('categoryName').value=c?.name||'';$('categoryDelete').hidden=!c;
  $('categorySave').disabled=!!c?.archived;$('categoryName').disabled=!!c?.archived;
  $('categoryDelete').textContent=c?.archived?'Restore / पुन्हा जोडा':'Delete / काढा';
  $('categoryStatus').textContent='';
 };
 let saving=false;
 async function change(archive){
  if(saving||failed||!writable)return;
  const kind=$('cashType').value,list=db.walletCategoriesV1||[],id=$('categoryCustom').value;
  const old=list.find(c=>c.kind===kind&&c.id===id),status=$('categoryStatus');
  const name=archive?old?.name:$('categoryName').value.normalize('NFC').trim().replace(/\s+/g,' ');
  if(!name||name.length>60||/[\u0000-\u001f\u202a-\u202e]/.test(name))return status.textContent='Enter a name up to 60 characters.';
  if(!archive&&(['own funds','opening funds','personal withdrawal','owner contribution','balance adjustment','internal transfer'].includes(categoryKey(name))||categoryList(kind).some(c=>c.id!==id&&[c.name,c.mr].some(v=>v&&categoryKey(v)===categoryKey(name)))))return status.textContent='Category already exists. Restore it if deleted.';
  if(!old&&list.length>=250)return status.textContent='Category limit reached.';
  if(archive&&!old.archived&&!await window.AOPDialog.confirm('Remove this category from new entries? Existing transactions will remain.'))return;
  if(failed||saving||list!==(db.walletCategoriesV1||list)||kind!==$('cashType').value)return;
  const item={id:id||crypto.randomUUID(),kind,name,archived:archive?!old.archived:false};
  db.walletCategoriesV1=old?list.map(c=>c===old?item:c):[...list,item];
  saving=true;save();await queue;saving=false;
  if(failed)return status.textContent='Save failed. Export backup before reloading.';
  const previous=$('cashCategory').value;
  categorySelect('cash');refreshCategories();
  const pick=item.archived?previous:item.id;
  if(Array.from($('cashCategory').options).some(o=>o.value===pick))$('cashCategory').value=pick;
  categoryAppearance('cash');cashRender();
 }
 $('categorySave').onclick=()=>change(false);$('categoryDelete').onclick=()=>change(true);
 $('cashType').onchange=()=>{categorySelect('cash');refreshCategories()};
 $('cashCategory').onchange=()=>categoryAppearance('cash');
 $('cashEditType').onchange=()=>categorySelect('cashEdit',cashEditTarget?.key===($('cashEditType').value==='income'?'dailyReceipts':'officeExpenses')?cashEditTarget.entry:null);
 $('cashEntryDate').onchange=()=>{if($('cashEntryDate').value){$('cashDay').value=$('cashEntryDate').value;cashRender()}};
 $('cashType').onchange();
}

// Wallet v3: classify balances for display without changing any stored payment mode.
function walletAccount(account){
  const a=String(account??'').trim().toLowerCase();
  return a==='cash'?'Cash':['bank','upi','bank transfer','cheque','neft','rtgs','imps'].includes(a)?'Bank':'Unclassified';
}

/* Wallet movements are independent from earned income and operating expenses.
   Each transfer is one persisted event, expanded into two display-only legs. */
function walletMovementRows(events){
  return (events||[]).flatMap((e,i)=>['Cash','Bank'].filter(a=>Number.isSafeInteger(e.delta?.[a])&&e.delta[a]!==0).map(a=>({
    date:e.date,kind:e.kind,idx:i,account:a,category:e.kind==='transfer'?'Internal transfer':e.kind==='contribution'?'Owner contribution':e.kind==='withdrawal'?'Personal withdrawal':'Balance adjustment',
    description:e.reason,amount:Math.abs(e.delta[a])/100,delta:e.delta[a],audit:e
  })));
}
function walletNewMovement(mode,amountText,reason,balance,date,createdAt,id){
  const raw=String(amountText).trim(), value=Number(raw), cents=Math.round(value*100);
  if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isSafeInteger(cents)||cents<0||cents>100000000000)throw Error('Enter a valid amount (up to two decimal places).');
  reason=String(reason).trim();if(!reason||reason.length>250)throw Error('Enter a reason (up to 250 characters).');
  const before={Cash:Math.round(balance.cash*100),Bank:Math.round(balance.bank*100)};
  const delta={Cash:0,Bank:0};let kind;
  if(!Object.values(before).every(Number.isSafeInteger))throw Error('Existing balance is invalid.');
  if(mode==='editCash'||mode==='editBank'){kind='adjustment';const a=mode==='editCash'?'Cash':'Bank';delta[a]=cents-before[a];}
  else if(mode==='addCash'||mode==='addBank'){kind='contribution';if(!cents)throw Error('Enter a positive amount.');delta[mode==='addCash'?'Cash':'Bank']=cents;}
  else if(mode==='drawCash'||mode==='drawBank'){kind='withdrawal';const a=mode==='drawCash'?'Cash':'Bank';if(!cents||cents>before[a])throw Error('Amount exceeds available funds.');delta[a]=-cents;}
  else if(mode==='cashToBank'||mode==='bankToCash'){kind='transfer';const from=mode==='cashToBank'?'Cash':'Bank',to=from==='Cash'?'Bank':'Cash';if(!cents||before[from]<cents)throw Error('Enter a positive amount not exceeding the source balance.');delta[from]=-cents;delta[to]=cents;}
  else throw Error('Invalid operation.');
  if(!delta.Cash&&!delta.Bank)throw Error('No balance change to record.');
  const after={Cash:before.Cash+delta.Cash,Bank:before.Bank+delta.Bank};
  if(!Object.values(after).every(Number.isSafeInteger))throw Error('Balance outside supported range.');
  return {id,date,createdAt,kind,mode,reason,before,delta,after};
}
function walletSum(rows,kind){return rows.filter(x=>x.kind===kind).reduce((s,x)=>s+Math.round(Number(x.amount)*100),0)/100}
function walletBalance(rows){return (Math.round(walletSum(rows,'income')*100)-Math.round(walletSum(rows,'expense')*100)+rows.reduce((sum,x)=>sum+(x.audit&&Number.isSafeInteger(x.delta)?x.delta:0),0))/100}
function walletDateLabel(day){if(!Number.isFinite(Date.parse(day+'T00:00:00Z')))return String(day);return new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(new Date(day+'T00:00:00Z'))}
function walletMonthLabel(day){return new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(day+'T00:00:00Z'))}
function walletShiftDate(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function walletBalances(rows,day){const dated=rows.filter(x=>x.date<=day),by=name=>dated.filter(x=>walletAccount(x.account)===name);return {cash:walletBalance(by('Cash')),bank:walletBalance(by('Bank')),unassigned:walletBalance(by('Unclassified')),unassignedCount:by('Unclassified').length,total:walletBalance(dated)}}
function walletFiltered(rows,day,period,account,type,query){const q=String(query||'').trim().toLowerCase();return rows.filter(x=>(period==='all'||(period==='month'?x.date.slice(0,7)===day.slice(0,7):x.date===day))&&(account==='all'||walletAccount(x.account)===account)&&(type==='all'||x.kind===type)&&(!q||[x.description,x.category,walletCategoryLabel(x),x.walletClient,x.walletRef,x.account,x.date].some(v=>String(v??'').toLowerCase().includes(q)))).sort((a,b)=>b.date.localeCompare(a.date)||b.idx-a.idx)}
function walletHistoryRows(a,day){return walletFiltered(a,day,$('walletPeriod').value,$('walletAccountFilter').value,$('walletTypeFilter').value,$('walletSearch').value)}
function walletMeter(value,max,color){const track=document.createElement('div'),bar=document.createElement('span');track.className='wallet-meter';bar.style.background=color;bar.style.width=Math.max(0,Math.min(100,value/max*100))+'%';track.append(bar);return track}
function walletPremium(day,a){
  const b=walletBalances(a,day);
  $('walletCash').textContent=money(b.cash);$('walletBank').textContent=money(b.bank);$('walletClosing').textContent=money(Math.round((b.cash+b.bank)*100)/100);
  $('walletAsOf').textContent='As of '+walletDateLabel(day)+' · Recorded Cash + Bank';
  $('walletNeedsReview').hidden=!(b.unassignedCount>0);
  $('walletReviewText').textContent=b.unassignedCount+' unassigned '+(b.unassignedCount===1?'entry':'entries')+' through this date · net '+money(b.unassigned)+'. All-entry closing balance: '+money(b.total)+'. Use Edit to assign Cash or Bank.';
  const month=a.filter(x=>x.date.slice(0,7)===day.slice(0,7)),inc=walletSum(month,'income'),out=walletSum(month,'expense');
  $('walletMonthLabel').textContent=walletMonthLabel(day)+' · all recorded dates';
  $('walletMonthIn').textContent=money(inc);$('walletMonthOut').textContent=money(out);$('walletMonthTotal').textContent=money(inc-out);
  const bars=$('walletBars');bars.replaceChildren();
  const next=new Date(day.slice(0,7)+'-01T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);next.setUTCDate(0);const end=next.getUTCDate();
  const weeks=Array.from({length:Math.ceil(end/7)},(_,i)=>month.filter(x=>Math.floor((+x.date.slice(8)-1)/7)===i));
  const max=Math.max(1,...weeks.flatMap(x=>[walletSum(x,'income'),walletSum(x,'expense')]));
  weeks.forEach((rows,i)=>{const row=document.createElement('div'),label=document.createElement('div');row.className='wallet-break-row';label.className='wallet-break-label';const name=document.createElement('span'),amount=document.createElement('span');name.textContent='Days '+(i*7+1)+'–'+Math.min(i*7+7,end);amount.textContent=money(walletSum(rows,'income'))+' / '+money(walletSum(rows,'expense'));label.append(name,amount);row.append(label,walletMeter(walletSum(rows,'income'),max,'#259568'),walletMeter(walletSum(rows,'expense'),max,'#c46a58'));bars.append(row)});
  categoryReport(month);
  const map=new Map();
  for(const x of db.invoices){const key=String(x.client||'Unknown'),v=map.get(key)||{total:0,received:0,due:0};v.total+=Number(x.total||0);v.received+=Number(x.received||0);v.due+=Number(x.due||0);map.set(key,v)}
  const p=$('walletPartyRows');p.replaceChildren();if(!map.size){const empty=document.createElement('p');empty.className='muted';empty.textContent='No clients with saved invoices.';p.append(empty)}
  for(const [name,v] of [...map].sort((a,b)=>b[1].due-a[1].due)){const row=document.createElement('div'),title=document.createElement('strong');row.className='wallet-party-card';title.textContent=name;row.append(title);for(const [label,value] of [['Billed',v.total],['Received',v.received],['Due',v.due]]){const block=document.createElement('div'),caption=document.createElement('span'),val=document.createElement('strong');caption.textContent=label;val.textContent=money(value);block.append(caption,val);row.append(block)}p.append(row)}
}
function walletView(name){for(const n of ['Overview','Party','History']){const active=n===name,b=$('wallet'+n);$('wallet'+n+'Panel').hidden=!active;b.setAttribute('aria-pressed',String(active));b.classList.toggle('gold',active);b.classList.toggle('light',!active)}}
for(const name of ['Overview','Party','History'])$('wallet'+name).onclick=()=>walletView(name);
for(const [id,n] of [['walletPrev',-1],['walletNext',1]])$(id).onclick=()=>{$('cashDay').value=walletShiftDate($('cashDay').value||today(),n);cashRender()};
$('walletToday').onclick=()=>{$('cashDay').value=today();cashRender()};
function walletQuick(kind){walletView('History');cashRender();$('cashType').value=kind;$('cashType').onchange();$('cashAmount').focus();$('walletEntryForm').scrollIntoView({block:'start',behavior:'smooth'})}
$('walletAddIncome').onclick=()=>walletQuick('income');$('walletAddExpense').onclick=()=>walletQuick('expense');
$('walletReview').onclick=()=>{walletView('History');$('walletPeriod').value='all';$('walletAccountFilter').value='Unclassified';$('walletTypeFilter').value='all';$('walletSearch').value='';cashRender();$('walletAccountFilter').focus()};
for(const id of ['walletPeriod','walletAccountFilter','walletTypeFilter'])$(id).onchange=cashRender;
$('walletSearch').oninput=cashRender;
function cashEntries(){return [...(db.dailyReceipts||[]).map((x,i)=>({...x,kind:'income',idx:i})),...(db.officeExpenses||[]).map((x,i)=>({...x,kind:'expense',idx:i}))].filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Number(x.amount)));}
function cashRender(){
  const day=$('cashDay').value||today();$('cashDay').value=day;
  if(categoryOwner!==db){
   categoryOwner=db;$('cashType').onchange();
   $('cashAmount').value=$('cashDesc').value=$('cashClient').value=$('cashCase').value='';
  }
  $('cashEntryDate').value=day;
  fillWalletLinks('cash',$('cashClient').value,$('cashCase').value);
  const a=walletAllEntries(),prior=a.filter(x=>x.date<day),onDay=a.filter(x=>x.date===day),rows=walletHistoryRows(a,day);
  $('walletOpening').textContent=money(walletBalance(prior));$('walletIn').textContent=money(walletSum(onDay,'income'));$('walletOut').textContent=money(walletSum(onDay,'expense'));
  $('cashSummary').textContent=rows.length+' '+(rows.length===1?'transaction':'transactions')+' · Receipts '+money(walletSum(rows,'income'))+' · Expenses '+money(walletSum(rows,'expense'))+' · Net '+money(walletBalance(rows));
  walletPremium(day,a);const body=$('cashRows');body.replaceChildren();
  if(!rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='No transactions match these filters.';td.className='muted';tr.append(td);body.append(tr)}
  for(const x of rows){const tr=document.createElement('tr'),desc=document.createElement('td'),title=document.createElement('span'),sub=document.createElement('span');title.className='wallet-tx-title';sub.className='wallet-tx-sub';title.textContent=x.description||x.category||'Transaction';sub.textContent=walletDateLabel(x.date)+' · '+(x.account||'Unassigned')+' · '+walletCategoryLabel(x)+(x.walletClient?' · '+x.walletClient:'')+(x.walletRef?' · '+x.walletRef:'')+(x.audit?' · '+(x.delta>0?'+':'−')+money(Math.abs(x.delta)/100)+' · '+money(x.audit.before[x.account]/100)+' → '+money(x.audit.after[x.account]/100)+' · Recorded '+new Date(x.audit.createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' · Ref '+x.audit.id:'');desc.append(title,sub);tr.append(desc);
    for(const [kind,cl] of [['income','wallet-receipt'],['expense','wallet-expense']]){const td=document.createElement('td');td.className=cl;td.textContent=x.kind===kind?money(x.amount):'—';tr.append(td)}
    const td=document.createElement('td'),actions=document.createElement('div'),edit=document.createElement('button'),del=document.createElement('button');actions.className='wallet-entry-actions';edit.type=del.type='button';edit.className='btn gold';edit.textContent='Edit';edit.onclick=()=>cashEditOpen(x,edit);del.className='btn light';del.textContent='Delete';del.onclick=async()=>{if(!writable||failed)return window.AOPDialog.alert('Cloud save unavailable. Download Backup before reloading.');const entries=x.kind==='income'?db.dailyReceipts:db.officeExpenses,entry=entries?.[x.idx];if(entry?.staffPayment){window.AOPDialog.alert('Manage staff payments in Staff Management → Payroll.');return;}if(!entry||!await window.AOPDialog.confirm(aopUiText('Delete this ledger entry?')))return;const index=entries.indexOf(entry);if(index<0||failed)return;try{const patch=walletLinkPatch(entry,x.kind,null,null,'');if(patch)db.legalWorkspaceV1=patch}catch(err){return window.AOPDialog.alert(err.message)}entries.splice(index,1);save();cashRender()};if(x.audit){const fixed=document.createElement('small');fixed.textContent='Recorded · use balance adjustment to correct';actions.append(fixed)}else if(x.staffPayment){const manage=document.createElement('button');manage.type='button';manage.className='btn light';manage.textContent='Staff Payroll';manage.onclick=()=>showTab('staffManagement');actions.append(manage)}else actions.append(edit,del);td.append(actions);tr.append(td);body.append(tr)
  }
}
let cashEditTarget=null,cashEditBusy=false;
function cashEditMessage(message){$('cashEditError').textContent=message;$('cashEditError').hidden=!message}
function cashEditOptions(target,source,value){const select=$(target);select.replaceChildren(...Array.from($(source).options,o=>o.cloneNode(true)));if(!Array.from(select.options).some(o=>o.value===value)){let option=document.createElement('option');option.value=value;option.textContent=value;select.append(option)}select.value=value}
function cashEditOpen(x,button){const key=x.kind==='income'?'dailyReceipts':'officeExpenses',entry=db[key]?.[x.idx];if(entry?.staffPayment){window.AOPDialog.alert('Manage staff payments in Staff Management → Payroll.');return;}if(!entry)return;cashEditTarget={key,entry,button};$('cashEditDate').value=entry.date;$('cashEditType').value=x.kind;cashEditOptions('cashEditAccount','cashAccount',entry.account||'Unclassified');categorySelect('cashEdit',entry);fillWalletLinks('cashEdit',entry.walletClient,linkedCase(entry,x.kind));$('cashEditAmount').value=entry.amount;$('cashEditDesc').value=entry.description??'';cashEditMessage('');$('cashEditSave').disabled=false;$('cashEditOverlay').hidden=false;$('cashEditDate').focus()}
function cashEditClose(){if(cashEditBusy)return;const button=cashEditTarget?.button;cashEditTarget=null;$('cashEditOverlay').hidden=true;if(button?.isConnected)button.focus()}
$('cashEditCancel').onclick=cashEditClose;
$('cashEditOverlay').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();cashEditClose()}if(e.key==='Tab'){const items=Array.from($('cashEditForm').querySelectorAll('input,select,button')).filter(el=>!el.disabled);if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}}});
$('cashEditForm').onsubmit=async e=>{e.preventDefault();if(!cashEditTarget||cashEditBusy)return;cashEditMessage('');if(!writable||failed)return cashEditMessage('Cloud save unavailable. Download Backup before reloading.');const date=$('cashEditDate').value,description=$('cashEditDesc').value.trim(),amount=Math.round(Number($('cashEditAmount').value)*100)/100;if(!date||!description||!Number.isSafeInteger(Math.round(amount*100))||amount!==Number($('cashEditAmount').value)||amount<=0)return cashEditMessage('Enter date, description and a positive amount / योग्य माहिती भरा.');const {key,entry}=cashEditTarget,idx=db[key]?.indexOf(entry)??-1;if(idx<0)return cashEditMessage('This entry no longer exists. Cancel and refresh the ledger.');const dest=$('cashEditType').value==='income'?'dailyReceipts':'officeExpenses';let updated;try{updated=prepareWalletEntry('cashEdit',entry,key==='dailyReceipts'?'income':'expense',date,description,amount)}catch(err){return cashEditMessage(err.message)}cashEditBusy=true;$('cashEditSave').disabled=$('cashEditCancel').disabled=true;if(key===dest)db[key][idx]=updated;else{db[key].splice(idx,1);(db[dest]??=[]).push(updated)}save();await queue;cashEditBusy=false;$('cashEditCancel').disabled=false;$('cashDay').value=date;cashRender();if(failed){cashEditMessage('Cloud save failed. Your changes are only in this session. Download Backup before reloading.');return}$('cashEditSave').disabled=false;cashEditClose();$('cashSummary').textContent+=' | Entry updated / नोंद सुधारली.'};
$('cashDay').onchange=cashRender;
$('cashAdd').onclick=async()=>{if(!writable||failed)return window.AOPDialog.alert('Cloud save unavailable. Download Backup before reloading.');const amount=Math.round(Number($('cashAmount').value)*100)/100,description=$('cashDesc').value.trim(),date=$('cashEntryDate').value;if(!date||!description||!Number.isFinite(amount)||amount<=0)return window.AOPDialog.alert('Enter date, description and positive amount');const k=$('cashType').value==='income'?'dailyReceipts':'officeExpenses',button=$('cashAdd');if(button.disabled)return;
 const category=selectedCategory('cash');
 try{
  if(!Number.isSafeInteger(Math.round(amount*100))||Number($('cashAmount').value)!==amount)throw Error('Enter a valid amount with up to two decimals.');
  if(category?.movement){
   const mode=(category.movement==='contribution'?'add':'draw')+walletAccount($('cashAccount').value);
   const event=walletNewMovement(mode,$('cashAmount').value,description,walletBalances(walletAllEntries(),date),date,new Date().toISOString(),crypto.randomUUID());
   (db.walletMovements??=[]).push(event);
  }else{
   const next=prepareWalletEntry('cash',null,null,date,description,amount);
   db[k].push(next);
  }
 }catch(err){return window.AOPDialog.alert(err.message)}
 button.disabled=true;save();await queue;button.disabled=false;if(failed)return;$('cashDay').value=date;
 $('cashClient').value=$('cashCase').value='';$('cashAmount').value='';$('cashDesc').value='';$('walletPeriod').value='day';$('walletTypeFilter').value=$('walletAccountFilter').value='all';$('walletSearch').value='';cashRender();if(!failed)$('cashSummary').textContent+=' · Entry saved / नोंद जतन झाली.'};
function walletAllEntries(){
 const refs=new Map();
 const links=db.legalWorkspaceV1?.financeLinks;
 if(Array.isArray(links))for(const link of links)if(Array.isArray(link?.items))for(const key of link.items)refs.set(key,link.id);
 return [...cashEntries().map(x=>({...x,walletRef:x.kind==='income'?x.courtBoardRef:refs.get('expense:'+x.p3ExpenseId)})),...walletMovementRows(db.walletMovements)]
}
function walletCsv(rows,name){const q=v=>'"'+String(v??'').replace(/^[\t\r\n ]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';const data=[['Date','Type','Payment mode','Available funds account','Category','Description','Amount (INR)','Signed adjustment (INR)','Before (INR)','After (INR)','Recorded at','Reference','Client','Case CNR','Current category'],...rows.map(x=>[x.date,x.kind,x.account||'Unassigned',walletAccount(x.account),x.category,x.description,x.amount,x.audit?x.delta/100:'',x.audit?x.audit.before[x.account]/100:'',x.audit?x.audit.after[x.account]/100:'',x.audit?.createdAt||'',x.audit?.id||'',x.walletClient||'',x.walletRef||'',walletCategoryLabel(x)])];proDownload(name,'\uFEFF'+data.map(x=>x.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
$('cashExport').onclick=()=>{const day=$('cashDay').value||today();walletCsv(walletHistoryRows(walletAllEntries(),day),'wallet-'+$('walletPeriod').value+'-'+day+'.csv')};
$('walletExportMonth').onclick=()=>{const day=$('cashDay').value||today();walletCsv(walletFiltered(walletAllEntries(),day,'month','all','all',''),'wallet-month-'+day.slice(0,7)+'.csv')};


function walletSetupMovements(){
 const quick=$('walletAddIncome')?.parentElement;if(!quick)return;
 const modes=[['editCash','Edit Cash / रोख दुरुस्ती'],['editBank','Edit Bank / बँक दुरुस्ती'],['cashToBank','Cash → Bank / रोख ते बँक'],['bankToCash','Bank → Cash / बँक ते रोख'],['addCash','Add Own Funds · Cash / स्वतःचे रोख'],['addBank','Add Own Funds · Bank / स्वतःचे बँक निधी']];
 const controls=document.createElement('div');controls.className='wallet-quick';controls.setAttribute('aria-label','Balance adjustments and fund transfers');
 const form=document.createElement('form');form.className='panel';form.hidden=true;form.style.margin='12px 0';form.setAttribute('aria-label','Wallet balance change');
 const heading=document.createElement('h3'),detail=document.createElement('p'),grid=document.createElement('div');grid.className='grid';detail.className='muted';
 function field(label,input){const wrap=document.createElement('label');wrap.className='field';wrap.textContent=label;wrap.append(input);grid.append(wrap);return wrap;}
 const amount=document.createElement('input');amount.type='number';amount.inputMode='decimal';amount.min='0';amount.step='0.01';amount.required=true;const amountLabel=field('Amount ₹',amount);
 const reason=document.createElement('input');reason.type='text';reason.required=true;reason.maxLength=250;field('Reason / कारण',reason);
 const status=document.createElement('p');status.setAttribute('role','status');status.className='muted';
 const buttons=document.createElement('div');buttons.className='wallet-quick';
 const submit=document.createElement('button');submit.type='submit';submit.className='btn gold';submit.textContent='Save / जतन करा';
 const cancel=document.createElement('button');cancel.type='button';cancel.className='btn light';cancel.textContent='Cancel / रद्द';buttons.append(submit,cancel);form.append(heading,detail,grid,status,buttons);
 let mode='',busy=false,opener=null;
 for(const [key,label] of modes){const b=document.createElement('button');b.type='button';b.className='btn light';b.textContent=label;b.disabled=!writable;b.onclick=()=>{if(busy||failed||!writable)return;mode=key;opener=b;$('cashDay').value=today();cashRender();const bal=walletBalances(walletAllEntries(),today());heading.textContent=label;detail.textContent='Today · Cash '+money(bal.cash)+' · Bank '+money(bal.bank)+' · Excluded from operating income and expenses.';amountLabel.firstChild.textContent=key.startsWith('edit')?'New balance ₹ / नवीन शिल्लक':'Amount ₹ / रक्कम';amount.value=key==='editCash'?bal.cash:key==='editBank'?bal.bank:'';reason.value='';status.textContent='';form.hidden=false;amount.focus();form.scrollIntoView({block:'nearest'});};controls.append(b)}
 cancel.onclick=()=>{if(!busy){form.hidden=true;opener?.focus()}};
 form.onsubmit=async e=>{e.preventDefault();if(busy||failed||!writable)return;try{const day=today(),event=walletNewMovement(mode,amount.value,reason.value,walletBalances(walletAllEntries(),day),day,new Date().toISOString(),crypto.randomUUID());if(!await window.AOPDialog.confirm('Save this balance change? Cash '+money(event.before.Cash/100)+' → '+money(event.after.Cash/100)+'; Bank '+money(event.before.Bank/100)+' → '+money(event.after.Bank/100)))return;
 if(busy||failed||!writable)return;
 // Recalculate after confirmation to prevent a stale preview being saved.
 const current=walletBalances(walletAllEntries(),day);if(Math.round(current.cash*100)!==event.before.Cash||Math.round(current.bank*100)!==event.before.Bank)throw Error('Balance changed. Review and try again.');
 busy=true;submit.disabled=cancel.disabled=true;(db.walletMovements??=[]).push(event);save();await queue;
 if(failed){status.textContent='Cloud save failed. Change is not confirmed; export backup before reloading.';return}
 form.hidden=true;$('cashDay').value=day;$('walletPeriod').value='day';$('walletAccountFilter').value=$('walletTypeFilter').value='all';$('walletSearch').value='';walletView('History');cashRender();$('cashSummary').textContent+=' · Balance change saved / नोंद जतन झाली.';opener?.focus();
 }catch(error){status.textContent=error.message||'Unable to save balance change.'}finally{busy=false;submit.disabled=cancel.disabled=false}};
 quick.after(controls,form);
 for(const [value,label] of [['adjustment','Balance adjustments'],['transfer','Internal transfers'],['contribution','Owner contributions'],['withdrawal','Personal withdrawals']]){const option=document.createElement('option');option.value=value;option.textContent=label;$('walletTypeFilter').append(option)}
}
categorySetup();walletSetupMovements();
walletRender=cashRender;
})()}else{(()=>{
function walletPremium(day,a,sum){let upto=a.filter(x=>x.date<=day);for(let [name,id] of [['Cash','walletCash'],['Bank','walletBank'],['UPI','walletUpi'],['Unclassified','walletUnknown']]){let rows=upto.filter(x=>(['Cash','Bank','UPI'].includes(x.account)?x.account:'Unclassified')===name);$(id).textContent=money(sum(rows,'income')-sum(rows,'expense'))}let month=a.filter(x=>x.date.slice(0,7)===day.slice(0,7)),inc=sum(month,'income'),out=sum(month,'expense');$('walletMonthTotal').textContent='Income: '+money(inc)+' | Expenses: '+money(out)+' | Net: '+money(inc-out);let bars=$('walletBars');bars.replaceChildren();let weeks=Array.from({length:5},(_,i)=>month.filter(x=>Math.floor((Number(x.date.slice(8))-1)/7)===i));let max=Math.max(1,...weeks.flatMap(x=>[sum(x,'income'),sum(x,'expense')]));weeks.forEach((x,i)=>{let row=document.createElement('div');row.style.margin='10px 0';let label=document.createElement('small');label.textContent='Days '+(i*7+1)+'–'+Math.min(i*7+7,31)+' · '+money(sum(x,'income'))+' / '+money(sum(x,'expense'));row.append(label);for(let [k,color] of [['income','#259568'],['expense','#c46a58']]){let bar=document.createElement('div');bar.style.cssText='height:9px;border-radius:5px;margin:4px 0;background:'+color+';width:'+Math.max(0,sum(x,k)/max*100)+'%';row.append(bar)}bars.append(row)});let map=new Map();for(let x of db.invoices){let key=String(x.client||'Unknown'),v=map.get(key)||{total:0,received:0,due:0};v.total+=Number(x.total||0);v.received+=Number(x.received||0);v.due+=Number(x.due||0);map.set(key,v)}let p=$('walletPartyRows');p.replaceChildren();for(let [name,v] of map){let row=document.createElement('p');row.textContent=name+' | Billed '+money(v.total)+' | Received '+money(v.received)+' | Due '+money(v.due);p.append(row)}}
for(let name of ['Overview','Party','History'])$('wallet'+name).onclick=()=>{for(let n of ['Overview','Party','History'])$('wallet'+n+'Panel').hidden=n!==name;};

function cashEntries(){return [...(db.dailyReceipts||[]).map((x,i)=>({...x,kind:'income',idx:i})),...(db.officeExpenses||[]).map((x,i)=>({...x,kind:'expense',idx:i}))].filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Number(x.amount)));}
function cashRender(){let day=$('cashDay').value||today();$('cashDay').value=day;let a=cashEntries(),sum=(xs,k)=>xs.filter(x=>x.kind===k).reduce((s,x)=>s+Math.round(Number(x.amount)*100),0)/100,prior=a.filter(x=>x.date<day),rows=a.filter(x=>x.date===day),opening=sum(prior,'income')-sum(prior,'expense'),inc=sum(rows,'income'),out=sum(rows,'expense');$('walletClosing').textContent=money(opening+inc-out);$('walletOpening').textContent=money(opening);$('walletIn').textContent=money(inc);$('walletOut').textContent=money(out);$('cashSummary').textContent='Opening: '+money(opening)+' | Receipts: '+money(inc)+' | Expenses: '+money(out)+' | Closing: '+money(opening+inc-out);walletPremium(day,a,sum);let body=$('cashRows');body.replaceChildren();for(let x of rows){let tr=document.createElement('tr');for(let v of [(x.account||'Unclassified')+' · '+(x.category||'Other')+' · '+x.description,x.kind==='income'?money(x.amount):'—',x.kind==='expense'?money(x.amount):'—']){let td=document.createElement('td');td.textContent=v;tr.append(td)}let td=document.createElement('td'),actions=document.createElement('div'),edit=document.createElement('button'),b=document.createElement('button');actions.className='wallet-entry-actions';edit.type=b.type='button';edit.className='btn gold';edit.textContent='Edit';edit.onclick=()=>cashEditOpen(x,edit);b.className='btn light';b.textContent='Delete';b.onclick=async()=>{if(!writable||failed)return window.AOPDialog.alert('Cloud save unavailable. Download Backup before reloading.');const entries=x.kind==='income'?db.dailyReceipts:db.officeExpenses,entry=entries?.[x.idx];if(!entry||!await window.AOPDialog.confirm('Delete this ledger entry?'))return;const index=entries.indexOf(entry);if(index<0||failed)return;entries.splice(index,1);save();cashRender()};actions.append(edit,b);td.append(actions);tr.append(td);body.append(tr)}}
let cashEditTarget=null,cashEditBusy=false;
function cashEditMessage(message){$('cashEditError').textContent=message;$('cashEditError').hidden=!message}
function cashEditOptions(target,source,value){const select=$(target);select.replaceChildren(...Array.from($(source).options,o=>o.cloneNode(true)));if(!Array.from(select.options).some(o=>o.value===value)){let option=document.createElement('option');option.value=value;option.textContent=value;select.append(option)}select.value=value}
function cashEditOpen(x,button){const key=x.kind==='income'?'dailyReceipts':'officeExpenses',entry=db[key]?.[x.idx];if(entry?.staffPayment){window.AOPDialog.alert('Manage staff payments in Staff Management → Payroll.');return;}if(!entry)return;cashEditTarget={key,entry,button};$('cashEditDate').value=entry.date;$('cashEditType').value=x.kind;cashEditOptions('cashEditAccount','cashAccount',entry.account||'Unclassified');cashEditOptions('cashEditCategory','cashCategory',entry.category||'Other');$('cashEditAmount').value=entry.amount;$('cashEditDesc').value=entry.description??'';cashEditMessage('');$('cashEditSave').disabled=false;$('cashEditOverlay').hidden=false;$('cashEditDate').focus()}
function cashEditClose(){if(cashEditBusy)return;const button=cashEditTarget?.button;cashEditTarget=null;$('cashEditOverlay').hidden=true;if(button?.isConnected)button.focus()}
$('cashEditCancel').onclick=cashEditClose;
$('cashEditOverlay').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();cashEditClose()}if(e.key==='Tab'){const items=Array.from($('cashEditForm').querySelectorAll('input,select,button')).filter(el=>!el.disabled);if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}}});
$('cashEditForm').onsubmit=async e=>{e.preventDefault();if(!cashEditTarget||cashEditBusy)return;cashEditMessage('');if(failed)return cashEditMessage('Cloud save unavailable. Download Backup before reloading.');const date=$('cashEditDate').value,description=$('cashEditDesc').value.trim(),amount=Math.round(Number($('cashEditAmount').value)*100)/100;if(!date||!description||!Number.isFinite(amount)||amount<=0)return cashEditMessage('Enter date, description and a positive amount / योग्य माहिती भरा.');const {key,entry}=cashEditTarget,idx=db[key]?.indexOf(entry)??-1;if(idx<0)return cashEditMessage('This entry no longer exists. Cancel and refresh the ledger.');const dest=$('cashEditType').value==='income'?'dailyReceipts':'officeExpenses',updated={...entry,date,description,amount,account:$('cashEditAccount').value,category:$('cashEditCategory').value};cashEditBusy=true;$('cashEditSave').disabled=$('cashEditCancel').disabled=true;if(key===dest)db[key][idx]=updated;else{db[key].splice(idx,1);(db[dest]??=[]).push(updated)}save();await queue;cashEditBusy=false;$('cashEditCancel').disabled=false;$('cashDay').value=date;cashRender();if(failed){cashEditMessage('Cloud save failed. Your changes are only in this session. Download Backup before reloading.');return}$('cashEditSave').disabled=false;cashEditClose();$('cashSummary').textContent+=' | Entry updated / नोंद सुधारली.'};
$('cashDay').onchange=cashRender;
$('cashAdd').onclick=()=>{let amount=Number($('cashAmount').value),description=$('cashDesc').value.trim(),date=$('cashDay').value;if(!date||!description||!Number.isFinite(amount)||amount<=0)return window.AOPDialog.alert('Enter date, description and positive amount');let k=$('cashType').value==='income'?'dailyReceipts':'officeExpenses';(db[k]??=[]).push({date,description,category:$('cashCategory').value,account:$('cashAccount').value,amount:Math.round(amount*100)/100});save();$('cashAmount').value='';$('cashDesc').value='';cashRender()};
$('cashExport').onclick=()=>{let q=v=>'"'+String(v??'').replace(/^[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';let rows=[['Date','Type','Category','Description','Amount'],...cashEntries().filter(x=>x.date===$('cashDay').value).map(x=>[x.date,x.kind,x.category,x.description,x.amount])];proDownload('daily-ledger-'+$('cashDay').value+'.csv','\uFEFF'+rows.map(x=>x.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8')};

walletRender=cashRender;
})()}

function renderProDraftCases(){
 const select=$('proDraftCase');if(!select)return;const a=db.ecourtCases||[],q=$('proDraftCaseSearch')?.value||'',old=select.value;
 const hits=a.map((x,i)=>({x,i,s:window.AOPCaseSearch?.score(x,q,'all')??1})).filter(v=>v.s>0).sort((a,b)=>b.s-a.s||(window.AOPCaseSearch?.compare(a.x,b.x)??0)||a.i-b.i);
 select.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent=hits.length?'Select a case / प्रकरण निवडा':'No matching cases';select.append(empty);
 for(const {x,i} of hits){const opt=document.createElement('option');opt.value=String(i);opt.textContent=caseSelectionLabel(x);select.append(opt)}if(hits.some(v=>String(v.i)===old))select.value=old;
}
if($('proDraftCaseSearch'))$('proDraftCaseSearch').oninput=renderProDraftCases;
function renderPro(){let a=db.ecourtCases||[],e=db.officeExpenses||[],received=db.invoices.reduce((s,x)=>s+Number(x.received||0),0),expense=e.reduce((s,x)=>s+Number(x.amount||0),0);$('proSummary').textContent='Cases: '+a.length+' | Pending: '+a.filter(x=>!caseDisposed(x)).length+' | Received: '+money(received)+' | Expenses: '+money(expense)+' | Net cash: '+money(received-expense);$('proMonth').value||=today().slice(0,7);$('proHearings').innerHTML=a.filter(x=>!caseDisposed(x)&&String(x.date_next_list||'').startsWith($('proMonth').value)).sort((x,y)=>String(x.date_next_list).localeCompare(y.date_next_list)).map(x=>'<p>'+esc(x.date_next_list)+' · '+esc(x.type_name)+' '+esc(x.reg_no)+'/'+esc(x.reg_year)+' · '+esc(casePartyTitle(x))+'</p>').join('')||'No saved hearings this month';renderProDraftCases();$('proExpenses').innerHTML=e.map(x=>'<p>'+esc(x.date)+' · '+esc(x.description)+' · '+money(x.amount)+'</p>').join('');$('proDocs').innerHTML=(db.officeDocuments||[]).map(x=>'<p>'+esc(x.name)+' · '+esc(x.cnr)+' · '+esc(x.ref)+'</p>').join('');}
$('proMonth').onchange=renderPro;
$('proExpenseAdd').onclick=()=>{let amount=Number($('proExpenseAmount').value),description=$('proExpenseDesc').value.trim();if(!description||!Number.isFinite(amount)||amount<=0)return window.AOPDialog.alert('Enter description and positive amount');(db.officeExpenses??=[]).push({date:$('proExpenseDate').value||today(),description,amount});save();renderPro();};
$('proDocAdd').onclick=()=>{let name=$('proDocName').value.trim(),ref=$('proDocRef').value.trim();if(!name||!ref)return window.AOPDialog.alert('Name and reference required');(db.officeDocuments??=[]).push({name,ref,cnr:$('proDocCnr').value.trim()});save();renderPro();};
$('proCalc').onclick=()=>{$('proCalcResult').textContent=money(Number($('proPrincipal').value)*Number($('proRate').value)*Number($('proYears').value)/100);};
$('proLand').onclick=()=>{$('proLandResult').textContent=(Number($('proGuntha').value)*1089).toFixed(2)+' sq ft';};
$('proDraftGenerate').onclick=()=>{const selected=$('proDraftCase').value;if(selected==='')return window.AOPDialog.alert('Select a case');let x=(db.ecourtCases||[])[Number(selected)];if(!x)return window.AOPDialog.alert('Select a case');$('proDraftText').value=[x.establishment_name,x.type_name+' '+x.reg_no+'/'+x.reg_year,caseParty(x,'p')+' विरुद्ध '+caseParty(x,'r'),$('proDraftType').value,'महोदय,','[अर्जदाराची बाजू, वस्तुस्थिती व कारणे येथे नमूद करा.]','[नेमकी विनंती येथे नमूद करा.]','दिनांक: '+today(),'अधिवक्ता / पक्षकार'].join('\n\n');};
$('proDraftDownload').onclick=()=>proDownload('legal-draft.txt',$('proDraftText').value,'text/plain;charset=utf-8');
$('proCsv').onclick=()=>{let q=v=>'"'+String(v??'').replace(/^[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';let rows=[['Type','Date','Description','Amount'],...db.invoices.map(x=>['Receipt',x.date,x.number,Number(x.received||0)]),...(db.officeExpenses||[]).map(x=>['Expense',x.date,x.description,x.amount])];proDownload('accounts.csv','\uFEFF'+rows.map(x=>x.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8');};
function otRender(){let box=$('otRows');box.replaceChildren();(db.officeRegister||[]).forEach((x,i)=>{let p=document.createElement('p');p.textContent=x.kind+' | '+x.date+' | '+x.name+' | '+x.note+' | '+(x.done?'Completed':'Open')+' ';let b=document.createElement('button');b.className='btn light';b.textContent=x.done?'Reopen':'Complete';b.onclick=()=>{x.done=!x.done;save();otRender()};p.append(b);box.append(p)});}
$('otAdd').onclick=()=>{let name=$('otName').value.trim();if(!name)return window.AOPDialog.alert('Enter subject');(db.officeRegister??=[]).push({kind:$('otKind').value,name,date:$('otDate').value||today(),note:$('otNote').value.trim(),done:false});save();otRender();$('otName').value='';};
$('otDeadline').onclick=()=>{let s=$('otStart').value,n=Number($('otDays').value);if(!s||!Number.isInteger(n)||n<0||n>365000)return window.AOPDialog.alert('Enter date and valid days');let d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);let f=$('otFiled').value;let delay=f?Math.max(0,Math.round((Date.parse(f)-d.getTime())/86400000)):null;$('otDeadlineResult').textContent='Calculated date: '+d.toISOString().slice(0,10)+(delay===null?'':' | Delay: '+delay+' days');};
$('otConvert').onclick=()=>{let g=Number($('otArea').value);$('otAreaResult').textContent=g>=0?(g/40).toFixed(4)+' acres | '+(g*1089).toFixed(2)+' sq ft | '+(g*1089*0.09290304).toFixed(2)+' sq m':'Invalid area';};
$('otFee').onclick=()=>{let v=Number($('otValue').value),r=Number($('otRate').value);$('otFeeResult').textContent=v>=0&&r>=0?money(v*r/100):'Invalid amount';};
$('otGenerate').onclick=()=>{$('otText').value=$('otFormat').value==='Letterhead'?[db.settings.name||'Advocate','Date: '+today(),'Subject: '+$('otSubject').value,'[Recipient]','[Content]','Advocate'].join('\n\n'):['TITLE SEARCH REPORT','Property: '+$('otSubject').value,'1. Instructions and scope','2. Property description','3. Documents actually examined','4. Chain of title','5. Revenue records and mutations','6. Encumbrances and litigation','7. Missing documents and qualifications','8. Opinion after verification','Advocate'].join('\n\n');};
$('otDownload').onclick=()=>proDownload('office-draft.txt',$('otText').value,'text/plain;charset=utf-8');
$('otMailCheck').onclick=()=>{let ids=[...new Set($('otMail').value.toUpperCase().match(/\b[A-Z]{4}\d{12}\b/g)||[])];let matches=(db.ecourtCases||[]).filter(x=>ids.includes(x.cino));$('otMailResult').textContent=matches.length?matches.map(x=>x.cino+' · '+x.type_name+' '+x.reg_no+'/'+x.reg_year).join(' | '):'No matching CNR found';};
otRender();

$('proPrint').onclick=()=>{let w=window.open('','_blank');if(!w)return window.AOPDialog.alert('Allow popups');let p=w.document.createElement('pre');p.textContent=$('proSummary').textContent+'\n\n'+$('proExpenses').innerText;w.document.body.append(p);w.print();};
$('proIcs').onclick=()=>{let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Advocate Office//Hearings//EN'];for(let x of db.ecourtCases||[]){if(caseDisposed(x)||!/^\d{4}-\d{2}-\d{2}$/.test(x.date_next_list))continue;let d=x.date_next_list.replace(/-/g,'');lines.push('BEGIN:VEVENT','UID:'+x.cino+'-'+d+'@advocate-office','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;TZID=Asia/Kolkata:'+d+'T090000','SUMMARY:Hearing '+x.cino,'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Hearing tomorrow','END:VALARM','BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Hearing today','END:VALARM','END:VEVENT');}lines.push('END:VCALENDAR');proDownload('hearings.ics',lines.join('\r\n'),'text/calendar');};


function validBrand(s){return typeof s==='string'&&s.length<=220000&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)}
function brandingImage(s,cls,alt){return validBrand(s)?'<img class="'+cls+'" src="'+s+'" alt="'+alt+'">':''}
function updateBranding(){
 const st=db.settings||{};$('officeBrandName').textContent=st.name||'आपले कायदेशीर कार्यालय';
 syncHomeProfile();
 for(const key of ['photo','stamp','signature']){let el=$('show_'+key);el.hidden=!validBrand(st[key]);if(!el.hidden)el.src=st[key];else el.removeAttribute('src')}
}
function normalizedBackup(d){if(!d||typeof d!=='object'||!Array.isArray(d.invoices)||!Array.isArray(d.clients))throw Error('Invalid backup');
 d.settings=d.settings&&typeof d.settings==='object'&&!Array.isArray(d.settings)?d.settings:{};for(const k of ['clients','ecourtCases','dailyReceipts','officeExpenses','officeRegister','officeDocuments','walletMovements']){if(d[k]===undefined)d[k]=[];if(!Array.isArray(d[k])||d[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Invalid backup');}
 if(d.walletCategoriesV1!==undefined){
 const a=d.walletCategoriesV1;
 if(!Array.isArray(a)||a.length>250||a.some(c=>!c||!['income','expense'].includes(c.kind)||typeof c.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(c.id)||typeof c.name!=='string'||!c.name.trim()||c.name.length>60||typeof c.archived!=='boolean')||new Set(a.map(c=>c.id)).size!==a.length)throw Error('Invalid wallet categories');
 }
 for(const e of d.walletMovements){if(!['adjustment','contribution','transfer','withdrawal'].includes(e.kind)||typeof e.id!=='string'||typeof e.reason!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!Number.isFinite(Date.parse(e.createdAt))||!['Cash','Bank'].every(a=>Number.isSafeInteger(e.before?.[a])&&Number.isSafeInteger(e.delta?.[a])&&Number.isSafeInteger(e.after?.[a])&&e.before[a]+e.delta[a]===e.after[a])||(e.kind==='transfer'&&e.delta.Cash+e.delta.Bank!==0))throw Error('Invalid wallet history in backup');}
 for(const x of d.invoices){if(!x||typeof x!=='object'||!Array.isArray(x.items))throw Error('Invalid invoice');x.id=typeof x.id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x.id)?x.id:crypto.randomUUID();for(const it of x.items){it.qty=Number(it.qty)||0;it.rate=Number(it.rate)||0;it.amount=Number(it.amount)||0;}for(const key of ['subtotal','discount','total','received','due'])x[key]=Number(x[key])||0;}
 for(const k of ['photo','stamp','signature'])if(!validBrand(d.settings[k]))delete d.settings[k];return d
}
for(const k of ['photo','stamp','signature']){
 $('brand_'+k).onchange=async e=>{if(!writable)return;const f=e.target.files[0];if(!f)return;try{if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>5*1024*1024)throw Error('Select a PNG, JPG or WebP under 5 MB.');let u=URL.createObjectURL(f),im=new Image();try{im.src=u;await im.decode();const c=document.createElement('canvas'),ratio=Math.min(1,500/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*ratio));c.height=Math.max(1,Math.round(im.height*ratio));c.getContext('2d').drawImage(im,0,0,c.width,c.height);const data=c.toDataURL('image/webp',.78);if(!validBrand(data))throw Error('Image is too large after resize');db.settings[k]=data;save();updateBranding();}finally{URL.revokeObjectURL(u)}}catch(e){window.AOPDialog.alert(e.message)}e.target.value=''};
 $('remove_'+k).onclick=()=>{if(!writable)return;delete db.settings[k];save();updateBranding()};
}
function renderHearings(){homeCourtReminders();}
$('liveFetch').disabled=true;$('liveStatus').textContent='Live court API is not connected. Use manual entry, TXT import or the official eCourts portal.';
const accountNotice=$('accountNotice');accountNotice.hidden=!!writable;accountNotice.textContent=writable?'':'Read-only workspace · Contact the office owner if access is required.';$('planBadge').textContent='';$('planBadge').hidden=true;$('adminLink').hidden=!cloud.admin;
if(!writable){$('accountNotice').classList.add('readonly-note');document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const id=b.id||'',txt=(b.textContent||'').trim();if(/^(Save|Add|Delete|Edit|Record|Update|Complete|Reopen|Remove|Import|Restore)/i.test(txt)||/^(save|add|clear|remove|cashAdd|caseAdd|liveFetch|otAdd|proDocAdd|proExpenseAdd)/.test(id)){e.preventDefault();e.stopImmediatePropagation();window.AOPDialog.alert('This workspace is read-only.');}},true);for(const x of document.querySelectorAll('input[type=file]'))x.disabled=true}
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});

// Each route builds its own table when opened. Keep invoice suggestions ready.
resetForm();loadSettings();renderDashboard();invoiceClientPicker?.refresh();


$('publicLogout').onclick=async()=>{await queue;if(failed&&!await window.AOPDialog.confirm('Unsaved changes exist. Export backup before signing out. Continue?'))return;const result=await window.officeSupabase.auth.signOut();if(result.error)window.AOPDialog.alert(result.error.message);else location.replace('/login.html');};

// Signal only after all dashboard handlers and initial render complete.
// Optional visual enhancements. The existing office remains usable if they fail.
try {
  if(window.AOPPremium){
    window.AOPPremium.start({getData:()=>db,showTab,today,isDisposed:caseDisposed,openCase:editLocalCase});
    const baseDashboard=renderDashboard,baseCases=renderCaseList;
    const refreshPremium=()=>{try{window.AOPPremium.refresh()}catch(e){console.warn('Premium view refresh failed',e)}};
    renderDashboard=function(){baseDashboard();refreshPremium()};
    renderCaseList=function(){baseCases();refreshPremium()};
  }
}catch(e){console.warn('Premium view unavailable',e)}
try {
 if(window.AOPLegalTools&&$('legalWorkspace'))window.AOPLegalTools.start({saveCaseFinance,getData:()=>db,canWrite:writable,canSave:()=>writable&&!failed,persist:async()=>{if(!writable||failed)return false;save();await queue;return !failed},showTab,navigateTool:id=>navigateOffice("legalWorkspace",id),goBack:officeBack,today});
}catch(e){console.warn('Legal Workspace unavailable',e);if($('legalStatus'))$('legalStatus').textContent='Legal Workspace could not start. Refresh the office.';}
try{if(window.AOPStaff&&$('staffWorkspace'))window.AOPStaff.start({getData:()=>db,canSave:()=>writable&&!failed&&cloud.permission==='owner',persist:async()=>{if(!writable||failed||cloud.permission!=='owner')return false;save();await queue;return !failed},today});else if($('staffWorkspace'))$('staffWorkspace').textContent='Staff Management could not load. Please refresh.';}catch(e){console.warn('Staff Management unavailable',e);if($('staffWorkspace'))$('staffWorkspace').textContent='Staff Management could not load. Please refresh.';}
try{window.AOPDocumentStudio?.start({getData:()=>db,userId:()=>cloud.userId,canSave:()=>writable&&!failed&&cloud.permission==='owner',persist:async()=>{if(!writable||failed||cloud.permission!=='owner')return false;save();await queue;return !failed},today});}catch(e){console.warn('Document Studio unavailable',e);$('documentWorkspace').textContent='Document Studio could not start. Please refresh.';}
initOfficeNavigation();
try{initSmartHome();v6Init()}catch(e){console.warn('Homepage enhancement unavailable',e)}
window.AOPNativeReminderOpen=()=>{navigateOffice('dashboard','',()=>{const center=$('smartReminderCenter');if(center){center.open=true;center.scrollIntoView({block:'start',behavior:'smooth'})}})};
if(window.AOPBoard&&window.AOPPremium?.openBoard&&$('courtBoardTab')){
 $('courtBoardTab').hidden=false;$('courtBoardTab').onclick=()=>window.AOPBoard.open();
}
window.aopOfficeReady=true;




