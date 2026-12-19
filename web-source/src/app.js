import {createClient} from '@supabase/supabase-js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const supabase=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:'aop-free-public-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
const root=document.getElementById('main'),notice=document.getElementById('notice');
const legacy='https://advocate-office-pro-subscription.pritamhanumantbhaler.chatgpt.site/android';
const returnURL=()=>location.origin+'/office.html';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rupees=x=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(x)||0);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateLabel=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x.split('-').reverse().join('/'):'—';
const brand='<div class="brand"><span class="logo" aria-hidden="true">⚖</span><div>Advocate Office PRO<small>FREE EDITION</small></div></div>';
const fields={
 clients:{label:'Clients',singular:'client',intro:'Maintain your client contact and office records.',columns:[['name','Client'],['phone','Phone'],['email','Email'],['address','Address']],form:[['name','Full name','text',1],['phone','Phone','tel'],['email','Email','email'],['address','Address','textarea'],['notes','Notes','textarea']]},
 cases:{label:'Cases',singular:'case',intro:'Track court matters, stages and next hearing dates.',columns:[['title','Case'],['number','Case number'],['court','Court'],['stage','Stage'],['hearing','Next hearing','date'],['status','Status']],form:[['title','Case title','text',1],['number','Case number','text'],['cnr','CNR (optional)','text'],['client','Client name','text'],['court','Court','text',1],['stage','Stage','text'],['hearing','Next hearing','date'],['status','Status','select',1,['Active','Pending','Disposed']],['notes','Notes','textarea']]},
 invoices:{label:'Invoices',singular:'invoice',intro:'Prepare fee documents, record collections and monitor dues.',columns:[['number','Invoice'],['client','Client'],['date','Date','date'],['total','Total','money'],['balance','Due','money']],form:[['number','Invoice number','text',1],['client','Client name','text',1],['date','Invoice date','date',1],['due','Payment due date','date'],['description','Item / legal service description','textarea',1],['total','Fee total (₹)','amount',1],['paid','Already received (₹)','amount'],['notes','Notes / payment instructions','textarea']]},
 receipts:{label:'Receipts',singular:'receipt',intro:'Record payments and print professional receipts.',columns:[['number','Receipt'],['client','Client'],['date','Date','date'],['amount','Received','money'],['method','Payment method']],form:[['number','Receipt number','text',1],['client','Client name','text',1],['date','Receipt date','date',1],['amount','Amount received (₹)','amount',1],['method','Payment method','select',1,['Cash','UPI','Bank transfer','Cheque','Other']],['invoice_id','Link to invoice (optional)','invoice'],['notes','Payment for / notes','textarea']]},
 wallet:{label:'Office Wallet',singular:'transaction',intro:'Track office income and expenses; not a client trust account.',columns:[['title','Description'],['type','Type'],['amount','Amount','money'],['date','Date','date'],['category','Category']],form:[['title','Description','text',1],['type','Type','select',1,['Income','Expense']],['amount','Amount (₹)','amount',1],['date','Date','date',1],['category','Category','text'],['method','Payment method','select',1,['Cash','UPI','Bank transfer','Cheque','Other']],['notes','Notes','textarea']]},
 diary:{label:'Court Diary',singular:'diary entry',intro:'Plan upcoming hearings and office reminders. Verify dates with official court records.',columns:[['title','Matter / reminder'],['date','Date','date'],['time','Time'],['court','Court'],['status','Status']],form:[['title','Matter / reminder','text',1],['date','Date','date',1],['time','Time','time'],['court','Court','text'],['status','Status','select',1,['Upcoming','Completed']],['notes','Notes','textarea']]}
};
let account=null,profile=null,records=[],isAdmin=false,page='overview',authMode='signin',loadedUser=null,epoch=0,recovery=false,menuOpen=false,busy=false,noticeTimer,query='';
let currentSession=null;
function toast(s){notice.className='notice';notice.textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{notice.textContent=''},5000)}
function errorText(e){return e?.message&&/email|password|rate|security|network|connection|confirm/i.test(e.message)?e.message:'The request could not be completed. Please retry.'}
function message(form,s,err=false){const el=form.querySelector('[data-message]');el.className='message'+(err?' error':'');el.textContent=s;el.hidden=false}
function busyForm(form,on){form.querySelectorAll('button[type="submit"]').forEach(b=>b.disabled=on)}
function setLoading(){root.innerHTML='<section class="loading"><span class="spinner"></span><h1>Advocate Office PRO</h1><p>Opening your secure workspace…</p></section>'}
function clearData(){account=null;profile=null;records=[];isAdmin=false;loadedUser=null;query='';page='overview'}
function authView(mode='signin',feedback=''){
 authMode=mode;const signup=mode==='signup',forgot=mode==='forgot',reset=mode==='reset';
 const heading=signup?'Create your free account':forgot?'Reset your password':reset?'Choose a new password':'Welcome back';
 const sub=signup?'Create an independent office account. Verify your email before accessing your records.':forgot?'We will send a secure password reset link to your registered email.':reset?'Enter a new password to recover your account.':'Sign in to your personal legal practice workspace.';
 const title=signup?'Create account':forgot?'Send reset link':reset?'Update password':'Sign in';
 root.innerHTML='<div class="auth-shell"><section class="brand-side">'+brand+'<div><h1>Your practice.<br><em>Your private office.</em></h1><p>Manage hearings, cases, legal billing and office expenses from one responsive workspace.</p><div class="feature-mini"><span>✦ Court diary</span><span>✦ Client records</span><span>✦ Invoices &amp; receipts</span><span>✦ Office wallet</span></div></div><div class="brand-foot">Free software subscription · Private account data · Made for advocates</div></section><section class="auth-main"><div class="auth-card"><span class="badge free">₹0 · Free edition</span><h2>'+heading+'</h2><p>'+sub+'</p>'+(!forgot&&!reset?'<div class="auth-tabs"><button type="button" data-auth="signin" class="'+(!signup?'selected':'')+'">Sign In</button><button type="button" data-auth="signup" class="'+(signup?'selected':'')+'">Sign Up</button></div>':'')+'<form id="auth-form">'+(signup?'<label for="full-name">Advocate / full name</label><input id="full-name" name="name" maxlength="150" autocomplete="name" required><label for="office-name">Office / firm name (optional)</label><input id="office-name" name="office" maxlength="200" autocomplete="organization">':'')+(!reset?'<label for="email">Email address</label><input id="email" type="email" name="email" autocomplete="email" maxlength="320" required placeholder="you@example.com">':'')+(!forgot?'<label for="password">Password</label><input id="password" type="password" name="password" minlength="'+(signup||reset?'10':'1')+'" maxlength="256" autocomplete="'+(signup||reset?'new-password':'current-password')+'" required'+(signup||reset?' placeholder="At least 10 characters"':'')+'>':'')+(signup||reset?'<label for="confirm">Confirm password</label><input id="confirm" type="password" name="confirm" minlength="10" maxlength="256" autocomplete="new-password" required>':'')+'<div data-message class="message" hidden></div><button class="button primary full" type="submit">'+title+'</button></form><div class="auth-links">'+(!forgot&&!reset&&!signup?'<button data-auth="forgot">Forgot password?</button><button data-action="resend">Resend verification email</button>':reset?'<button data-action="logout">Cancel and sign out</button>':'<button data-auth="signin">Back to sign in</button>')+'</div><div class="auth-footer">New Email/Password accounts use a separate workspace. Existing ChatGPT office records remain available in the <a href="'+legacy+'">original office</a>.<br><a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a> · <a href="/">Product information</a></div></div></section></div>';
 if(feedback)message(document.getElementById('auth-form'),feedback);
 document.getElementById('auth-form').addEventListener('submit',submitAuth);
}
async function submitAuth(e){
 e.preventDefault();const form=e.currentTarget;if(busy)return;busy=true;busyForm(form,true);const f=new FormData(form);const email=String(f.get('email')||'').trim(),password=String(f.get('password')||'');const mode=authMode;
 try{
  if((mode==='signup'||mode==='reset')&&(password!==f.get('confirm')||password.length<10))throw Error('Passwords must match and contain at least 10 characters.');
  if(mode==='signup'){
   const name=String(f.get('name')||'').trim(),office=String(f.get('office')||'').trim();if(!name)throw Error('Enter your full name.');
   const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:returnURL(),data:{display_name:name,office_name:office}}});if(error)throw error;
   if(data.session){await initialize(data.session)}else{form.reset();message(form,'If registration is available for this address, check your inbox for a verification link. You must verify your email before opening your office.')}
  }else if(mode==='signin'){
   const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;await initialize(data.session);
  }else if(mode==='forgot'){
   const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:returnURL()});if(error)throw error;form.reset();message(form,'If this account exists, a password reset link will be sent when email delivery is configured.');
  }else if(mode==='reset'){
   const {error}=await supabase.auth.updateUser({password});if(error)throw error;recovery=false;await supabase.auth.signOut();clearData();authView('signin','Password updated. Sign in with your new password.');
  }
 }catch(err){message(form,errorText(err),true)}finally{busy=false;busyForm(form,false)}
}
async function resend(){const form=document.getElementById('auth-form'),email=form?.querySelector('[name=email]')?.value.trim();if(!email||!form.querySelector('[name=email]').checkValidity()){message(form,'Enter a valid email address first.',true);return}if(busy)return;busy=true;try{const{error}=await supabase.auth.resend({type:'signup',email,options:{emailRedirectTo:returnURL()}});if(error)throw error;message(form,'If confirmation is pending, a verification email was requested.')}catch(e){message(form,errorText(e),true)}finally{busy=false}}
async function initialize(session){
 currentSession=session;
 if(!session){epoch++;clearData();if(!recovery)authView();return}
 if(recovery){authView('reset');return}
 if(loadedUser===session.user.id&&account&&profile)return;
 const ticket=++epoch;setLoading();
 try{
  const {data,error}=await supabase.auth.getUser();if(error||!data.user)throw new Error('Please sign in again.');
  const user=data.user;
  if(!user.email_confirmed_at){await supabase.auth.signOut();if(ticket===epoch)authView('signin','Please verify your email before signing in.');return}
  if(ticket!==epoch)return;account=user;
  const {data:blocked,error:blockError}=await supabase.from('aop_free_suspensions').select('user_id').eq('user_id',user.id).maybeSingle();if(blockError)throw blockError;
  if(ticket!==epoch)return;
  if(blocked){loadedUser=user.id;root.innerHTML='<section class="panel blocked"><h1>Account suspended</h1><p>Contact support to restore access. Your office records have not been deleted.</p><button class="dark" data-action="logout">Sign out</button></section>';return}
  const {data:p,error:pError}=await supabase.from('aop_free_profiles').select('*').eq('user_id',user.id).maybeSingle();if(pError)throw pError;if(ticket!==epoch)return;
  profile=p;
  if(!p){const name=String(user.user_metadata?.display_name||'').trim().slice(0,150),office=String(user.user_metadata?.office_name||'').trim().slice(0,200);setupProfile(name,office);return}
  const [rr,ar]=await Promise.all([supabase.from('aop_free_records').select('id,kind,payload,created_at,updated_at').order('created_at',{ascending:false}).limit(10000),supabase.rpc('aop_free_is_admin')]);if(rr.error)throw rr.error;if(ar.error)throw ar.error;if(ticket!==epoch)return;
  records=rr.data||[];isAdmin=ar.data===true;loadedUser=user.id;renderWorkspace();
 }catch(e){if(ticket!==epoch)return;clearData();root.innerHTML='<section class="panel blocked"><h1>Unable to load office</h1><p>'+esc(errorText(e))+'</p><button class="dark" data-action="retry">Retry</button> <button class="outline" data-action="logout">Sign Out</button></section>'}
}
function setupProfile(name,office){
 root.innerHTML='<section class="panel blocked">'+brand+'<h1>Complete your office profile</h1><p class="muted">Your verified email is '+esc(account.email)+'.</p><form id="profile-setup"><label>Advocate / full name<input name="display_name" maxlength="150" value="'+esc(name)+'" required></label><label>Office / firm name<input name="office_name" maxlength="200" value="'+esc(office)+'"></label><div data-message class="message" hidden></div><button class="primary full" type="submit">Open my office</button></form><button class="ghost" data-action="logout">Sign out</button></section>';
 document.getElementById('profile-setup').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);busyForm(f,true);try{const name=String(d.get('display_name')).trim();if(!name)throw Error('Enter a valid name.');const{error}=await supabase.from('aop_free_profiles').insert({display_name:name,office_name:String(d.get('office_name')).trim()});if(error&&error.code!=='23505')throw error;await initialize(currentSession)}catch(err){message(f,errorText(err),true)}finally{busyForm(f,false)}});
}
function list(kind){return records.filter(r=>r.kind===kind)}
function received(invoice){return Number(invoice.payload.paid||0)+list('receipts').filter(r=>r.payload.invoice_id===invoice.id).reduce((sum,r)=>sum+Number(r.payload.amount||0),0)}
function balance(invoice){return Math.max(0,Number(invoice.payload.total||0)-received(invoice))}
function dashboard(){
 const cases=list('cases'),active=cases.filter(x=>x.payload.status!=='Disposed'),days=[...active.filter(x=>x.payload.hearing&&x.payload.hearing>=today()).map(x=>({title:x.payload.title,date:x.payload.hearing,sub:x.payload.court})),...list('diary').filter(x=>x.payload.status!=='Completed'&&x.payload.date>=today()).map(x=>({title:x.payload.title,date:x.payload.date,sub:x.payload.court||x.payload.time||'Reminder'}))].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,7),due=list('invoices').reduce((s,x)=>s+balance(x),0),wallet=list('wallet').reduce((s,x)=>s+(x.payload.type==='Income'?1:-1)*Number(x.payload.amount||0),0);
 return '<div class="page-title"><div><h1>Overview</h1><p>Good day, '+esc(profile.display_name)+'. Here is your office at a glance.</p></div><span class="badge">'+dateLabel(today())+'</span></div><div class="stats">'+[['Active cases',active.length],['Clients',list('clients').length],['Fees due',rupees(due)],['Office wallet',rupees(wallet)]].map(([k,v])=>'<div class="stat"><label>'+k+'</label><strong>'+esc(v)+'</strong></div>').join('')+'</div><section class="panel"><h2>Quick actions</h2><div class="quick">'+[['cases','Add case'],['clients','Add client'],['invoices','Create invoice'],['receipts','Record receipt'],['wallet','Add transaction'],['diary','Add reminder']].map(([k,v])=>'<button class="outline" data-create="'+k+'">+ '+v+'</button>').join('')+'</div></section><div class="split"><section class="panel"><h2>Upcoming hearings &amp; reminders</h2>'+(days.length?days.map(x=>'<div class="hearing"><div><strong>'+esc(x.title)+'</strong><br><span>'+esc(x.sub)+'</span></div><span class="badge">'+dateLabel(x.date)+'</span></div>').join(''):'<div class="empty"><strong>No upcoming entries</strong>Add a hearing or court diary reminder.</div>')+'</section><section class="panel"><h2>Billing summary</h2><div class="hearing"><span>Invoices issued</span><strong>'+rupees(list('invoices').reduce((s,x)=>s+Number(x.payload.total||0),0))+'</strong></div><div class="hearing"><span>Recorded payments</span><strong>'+rupees(list('invoices').reduce((s,x)=>s+received(x),0))+'</strong></div><div class="hearing"><span>Outstanding fees</span><strong>'+rupees(due)+'</strong></div><p class="small muted">Linked receipts automatically reduce the invoice balance. Office Wallet is tracked separately.</p></section></div>';
}
function displayValue(r,k,type){let v=k==='balance'?balance(r):r.payload[k];if(type==='money')return rupees(v);if(type==='date')return dateLabel(v);return esc(v||'—')}
function recordPage(kind){
 const spec=fields[kind];if(!spec)return '';return '<div class="page-title"><div><h1>'+spec.label+'</h1><p>'+spec.intro+'</p></div><button class="primary" data-create="'+kind+'">+ Add '+spec.singular+'</button></div><section class="panel"><div class="row-head"><strong id="record-count">'+list(kind).length+' records</strong><input type="search" aria-label="Search records" id="record-search" placeholder="Search '+spec.label.toLowerCase()+'…" value="'+esc(query)+'"></div><div id="table-area">'+recordTable(kind)+'</div></section>';
}
function recordTable(kind){
 const spec=fields[kind],q=query.toLowerCase().trim(),rows=list(kind).filter(r=>!q||JSON.stringify(r.payload).toLowerCase().includes(q));
 return rows.length?'<div class="table-wrap"><table><thead><tr>'+spec.columns.map(([,label])=>'<th>'+label+'</th>').join('')+'<th>Actions</th></tr></thead><tbody>'+rows.map(r=>'<tr>'+spec.columns.map(([k,l,t])=>'<td>'+displayValue(r,k,t)+'</td>').join('')+'<td><div class="row-actions"><button class="outline" data-edit="'+esc(r.id)+'">Edit</button>'+(['invoices','receipts'].includes(kind)?'<button class="outline" data-print="'+esc(r.id)+'">Print</button>':'')+'<button class="danger" data-delete="'+esc(r.id)+'">Delete</button></div></td></tr>').join('')+'</tbody></table></div>':'<div class="empty"><strong>'+(!q?'No '+spec.label.toLowerCase()+' yet':'No matching records')+'</strong>'+(!q?'Use Add to create your first record.':'Try a different search.')+'</div>';
}
function settings(){return '<div class="page-title"><div><h1>Settings</h1><p>Manage your professional office profile.</p></div></div><section class="panel"><h2>Office profile</h2><form id="settings-form"><div class="split"><div><label>Verified email<input type="email" readonly value="'+esc(account.email)+'"></label><label>Advocate / full name<input name="display_name" required maxlength="150" value="'+esc(profile.display_name)+'"></label><label>Office / firm name<input name="office_name" maxlength="200" value="'+esc(profile.office_name)+'"></label></div><div><label>Phone<input name="phone" maxlength="40" value="'+esc(profile.phone)+'"></label><label>Office address<textarea name="address" maxlength="1000">'+esc(profile.address)+'</textarea></label></div></div><div data-message class="message" hidden></div><button class="dark" type="submit">Save profile</button></form></section><section class="panel"><h2>Account &amp; backup</h2><p class="muted">Download your office records as a JSON backup. Keep this file private. For password recovery, sign out and use Forgot password.</p><div class="quick"><button class="outline" data-action="export">Download backup</button><button class="outline" data-action="logout">Sign out</button><a class="button outline" href="'+legacy+'">Original ChatGPT office</a></div></section>'}
function adminPage(){return '<div class="page-title"><div><h1>User Management</h1><p>Account metadata only. Legal office records remain private.</p></div><button class="outline" data-action="admin-refresh">Refresh</button></div><section class="panel" id="admin-area"><p>Loading accounts…</p></section>'}
async function fetchAdmin(){
 const el=document.getElementById('admin-area');if(!el||!isAdmin)return;
 const [a,s]=await Promise.all([supabase.from('aop_free_profiles').select('user_id,email,display_name,office_name,created_at').order('created_at',{ascending:false}).limit(1000),supabase.from('aop_free_suspensions').select('user_id')]);
 if(!el.isConnected)return;if(a.error||s.error){el.innerHTML='<p role="alert">Could not load account metadata.</p>';return}
 const blocked=new Set((s.data||[]).map(x=>x.user_id));
 el.innerHTML='<div class="table-wrap"><table><thead><tr><th>User</th><th>Email</th><th>Office</th><th>Status</th><th>Action</th></tr></thead><tbody>'+a.data.map(x=>'<tr><td>'+esc(x.display_name)+'</td><td>'+esc(x.email)+'</td><td>'+esc(x.office_name)+'</td><td>'+ (blocked.has(x.user_id)?'Suspended':'Active')+'</td><td>'+(x.user_id!==account.id?'<button class="outline" data-suspend="'+esc(x.user_id)+'" data-blocked="'+blocked.has(x.user_id)+'">'+(blocked.has(x.user_id)?'Restore':'Suspend')+'</button>':'Current account')+'</td></tr>').join('')+'</tbody></table></div>';
}
function renderWorkspace(){
 if(!profile||!account)return;
 const tabs=[['overview','Overview'],...Object.entries(fields).map(([k,v])=>[k,v.label]),['settings','Settings'],...(isAdmin?[['admin','User Management']]:[])];
 root.innerHTML='<div class="app"><aside class="sidebar '+(menuOpen?'open':'')+'">'+brand+'<nav class="navlist" aria-label="Office navigation">'+tabs.map(([id,l])=>'<button data-page="'+id+'" class="'+(page===id?'active':'')+'" '+(page===id?'aria-current="page"':'')+'>'+l+'</button>').join('')+'</nav><div class="side-footer"><strong>'+esc(profile.display_name)+'</strong>'+esc(profile.office_name||'Personal office')+'<br><button class="ghost" data-action="logout">Sign out</button></div></aside><section class="workspace"><header class="topbar"><div><button class="mobile-menu outline" data-action="menu" aria-label="Toggle navigation">☰</button> <strong>'+esc(profile.office_name||'My Office')+'</strong></div><div class="right"><span class="badge free">Free account</span><button class="outline" data-page="settings">Account</button><button class="ghost" data-action="logout">Sign out</button></div></header><div class="page">'+(page==='overview'?dashboard():page==='settings'?settings():page==='admin'&&isAdmin?adminPage():recordPage(page))+'</div></section></div>';
 document.getElementById('record-search')?.addEventListener('input',e=>{query=e.target.value;document.getElementById('table-area').innerHTML=recordTable(page)});
 document.getElementById('settings-form')?.addEventListener('submit',saveSettings);if(page==='admin'&&isAdmin)void fetchAdmin();
}
async function saveSettings(e){e.preventDefault();const form=e.currentTarget,d=Object.fromEntries(new FormData(form));busyForm(form,true);try{for(const k in d)d[k]=String(d[k]).trim();if(!d.display_name)throw Error('Enter your full name.');const {data,error}=await supabase.from('aop_free_profiles').update(d).eq('user_id',account.id).select().single();if(error)throw error;profile=data;renderWorkspace();toast('Office profile saved.')}catch(err){message(form,errorText(err),true)}finally{busyForm(form,false)}}
function defaultValue(k,type){if(type==='date'&&k==='date')return today();if(k==='paid')return 0;if(k==='number'&&page==='invoices')return 'INV-'+Date.now().toString().slice(-7);return ''}
function fieldHTML(f,p){
 const [key,label,type,required,options]=f,v=p[key]??defaultValue(key,type),need=required?' required':'',wide=type==='textarea'?' class="wide"':'';
 let control;if(type==='select')control='<select name="'+key+'"'+need+'>'+options.map(opt=>'<option'+(v===opt?' selected':'')+'>'+opt+'</option>').join('')+'</select>';
 else if(type==='invoice')control='<select name="'+key+'"><option value="">Unlinked receipt</option>'+list('invoices').map(x=>'<option value="'+esc(x.id)+'"'+(v===x.id?' selected':'')+'>'+esc(x.payload.number+' · '+x.payload.client+' · due '+rupees(balance(x)))+'</option>').join('')+'</select>';
 else if(type==='textarea')control='<textarea name="'+key+'" maxlength="2000"'+need+'>'+esc(v)+'</textarea>';
 else{const real=type==='amount'?'number':type;control='<input name="'+key+'" type="'+real+'" value="'+esc(v)+'"'+need+(type==='amount'?' min="0" max="1000000000" step="0.01"':' maxlength="'+(key==='cnr'?16:300)+'"')+'>'}
 return '<div'+wide+'><label>'+label+control+'</label></div>';
}
function openEditor(kind,r=null){
 if(!fields[kind])return;const spec=fields[kind];const div=document.createElement('div');div.className='modal-back';div.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="editor-title"><div class="modal-head"><h2 id="editor-title">'+(r?'Edit ':'Add ')+spec.singular+'</h2><button class="ghost" data-action="close-modal" aria-label="Close">✕</button></div><form id="record-form"><div class="fields">'+spec.form.map(f=>fieldHTML(f,r?.payload||{})).join('')+'</div><div data-message class="message" hidden></div><div class="modal-foot"><button class="outline" type="button" data-action="close-modal">Cancel</button><button class="primary" type="submit">Save '+spec.singular+'</button></div></form></section>';document.body.append(div);div.querySelector('input:not([readonly]),select')?.focus();
 div.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget;busyForm(form,true);
  try{const raw=Object.fromEntries(new FormData(form)),payload={};for(const [k,l,t,req] of spec.form){let val=String(raw[k]??'').trim();if(req&&!val)throw Error(l+' is required.');if(t==='amount'){const n=Number(val||0);if(!Number.isFinite(n)||n<0||n>1e9)throw Error('Enter a valid amount.');payload[k]=Math.round(n*100)/100}else payload[k]=val}
   if(kind==='cases'&&payload.cnr){payload.cnr=payload.cnr.toUpperCase();if(!/^[A-Z0-9]{16}$/.test(payload.cnr))throw Error('Enter a valid 16-character CNR.')}
   if(kind==='invoices'&&(!payload.total||payload.paid>payload.total))throw Error('Invoice total must be positive and received fees cannot exceed it.');
   if(['wallet','receipts'].includes(kind)&&!payload.amount)throw Error('Amount must be greater than zero.');
   if(kind==='receipts'&&payload.invoice_id){const inv=list('invoices').find(x=>x.id===payload.invoice_id);if(!inv)throw Error('Linked invoice is unavailable.');const allowance=balance(inv)+(r?.payload.invoice_id===inv.id?Number(r.payload.amount):0);if(payload.amount>allowance)throw Error('Receipt amount cannot exceed the invoice balance.')}
   if(kind==='invoices'&&r&&payload.total<payload.paid+list('receipts').filter(x=>x.payload.invoice_id===r.id).reduce((s,x)=>s+Number(x.payload.amount||0),0))throw Error('Invoice total cannot be below recorded payments.');
   const res=r?await supabase.from('aop_free_records').update({payload}).eq('id',r.id).eq('updated_at',r.updated_at).select().maybeSingle():await supabase.from('aop_free_records').insert({kind,payload}).select().single();if(res.error)throw res.error;if(!res.data)throw Error('Another session changed this record. Refresh before saving.');records=r?records.map(x=>x.id===r.id?res.data:x):[res.data,...records];div.remove();page=kind;query='';renderWorkspace();toast('Record saved.');
  }catch(err){message(form,err.message||'Could not save.',true)}finally{busyForm(form,false)}
 });
}
function printRecord(r){
 if(!r||!['invoices','receipts'].includes(r.kind))return;const p=r.payload,invoice=r.kind==='invoices';
 root.innerHTML='<div class="print-actions"><button class="outline" data-action="back">Back</button><button class="dark" data-action="print-now">Print / Save PDF</button></div><article class="print-sheet"><div>'+brand+'</div><h1>'+ (invoice?'FEE INVOICE':'PAYMENT RECEIPT')+'</h1><p><strong>'+esc(profile.display_name)+'</strong>\n'+esc(profile.office_name)+'\n'+esc(profile.address)+'\n'+esc(profile.phone)+'</p><hr><div class="split"><div><b>'+ (invoice?'Invoice':'Receipt')+' no.</b> '+esc(p.number)+'<br><b>Date:</b> '+dateLabel(p.date)+'</div><div><b>Client:</b> '+esc(p.client)+(invoice&&p.due?'<br><b>Due date:</b> '+dateLabel(p.due):'')+'</div></div><hr>'+(invoice?'<table><thead><tr><th>Legal service</th><th>Fee amount</th></tr></thead><tbody><tr><td>'+esc(p.description)+'</td><td>'+rupees(p.total)+'</td></tr></tbody></table><p><b>Total:</b> '+rupees(p.total)+'<br><b>Received:</b> '+rupees(received(r))+'<br><b>Balance:</b> '+rupees(balance(r))+'</p>':'<p><b>Received:</b> '+rupees(p.amount)+'<br><b>Payment method:</b> '+esc(p.method)+'</p>')+'<p>'+esc(p.notes)+'</p><hr><p>Authorised signature: ___________________</p></article>';
}
async function removeRecord(r){if(!r)return;if(r.kind==='invoices'&&list('receipts').some(x=>x.payload.invoice_id===r.id)){toast('Remove or unlink receipts before deleting this invoice.');return}if(!confirm('Delete this '+fields[r.kind].singular+'? This action cannot be undone.'))return;try{const {data,error}=await supabase.from('aop_free_records').delete().eq('id',r.id).eq('updated_at',r.updated_at).select('id').maybeSingle();if(error||!data)throw error||Error('Record changed. Refresh and try again.');records=records.filter(x=>x.id!==r.id);renderWorkspace();toast('Record deleted.')}catch(e){toast(errorText(e))}}
function exportBackup(){const blob=new Blob([JSON.stringify({app:'Advocate Office PRO Free public workspace',version:1,exportedAt:new Date().toISOString(),profile,records},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='advocate-office-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function suspend(button){if(!isAdmin)return;const user_id=button.dataset.suspend,blocked=button.dataset.blocked==='true';if(!confirm(blocked?'Restore this account?':'Suspend this account? Office data will be retained.'))return;button.disabled=true;try{const r=blocked?await supabase.from('aop_free_suspensions').delete().eq('user_id',user_id):await supabase.from('aop_free_suspensions').insert({user_id});if(r.error)throw r.error;await fetchAdmin();toast(blocked?'Access restored.':'Account suspended.')}catch(e){toast(errorText(e))}finally{button.disabled=false}}
document.addEventListener('click',async e=>{
 const button=e.target.closest('button');if(!button)return;const d=button.dataset;
 if(d.auth){authView(d.auth);return}
 if(d.page&&account&&profile){if(d.page==='admin'&&!isAdmin)return;page=d.page;query='';menuOpen=false;renderWorkspace();return}
 if(d.create&&account&&profile){openEditor(d.create);return}
 if(d.edit){const r=records.find(x=>x.id===d.edit);if(r)openEditor(r.kind,r);return}
 if(d.print){printRecord(records.find(x=>x.id===d.print));return}
 if(d.delete){await removeRecord(records.find(x=>x.id===d.delete));return}
 if(d.suspend){await suspend(button);return}
 switch(d.action){
  case 'resend':await resend();break;
  case 'logout':epoch++;clearData();recovery=false;await supabase.auth.signOut();authView();break;
  case 'retry':await initialize(currentSession);break;
  case 'menu':menuOpen=!menuOpen;document.querySelector('.sidebar')?.classList.toggle('open',menuOpen);break;
  case 'close-modal':button.closest('.modal-back')?.remove();break;
  case 'export':exportBackup();break;
  case 'admin-refresh':await fetchAdmin();break;
  case 'back':renderWorkspace();break;
  case 'print-now':window.print();break;
 }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelector('.modal-back')?.remove();menuOpen=false;document.querySelector('.sidebar')?.classList.remove('open')}});
const fragment=new URLSearchParams(location.hash.slice(1));recovery=fragment.get('type')==='recovery';
supabase.auth.onAuthStateChange((event,session)=>{
 if(event==='PASSWORD_RECOVERY')recovery=true;
 setTimeout(()=>{if(event==='SIGNED_OUT'){epoch++;clearData();recovery=false;authView();return}if(event==='INITIAL_SESSION'||event==='SIGNED_IN'||event==='PASSWORD_RECOVERY')void initialize(session)},0);
});
