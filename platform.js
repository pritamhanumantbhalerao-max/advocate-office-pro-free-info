(()=>{"use strict";
const url="https://bucwzyettrqfudcmmzlt.supabase.co",key="sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42";
const publicHome=document.currentScript?.hasAttribute("data-public-home");
const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text??"";if(cls)n.className=cls;return n;};
async function api(action,data={},token){const r=await fetch(url+"/functions/v1/public-platform",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify({action,...data}),cache:"no-store",referrerPolicy:"no-referrer"});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Platform service unavailable.");return d;}
async function news(){const target=document.getElementById("platformNews");if(!target)return;try{const d=await api("status"),s=d.settings;const entries=[];if(!s.signup_open)entries.push(["Registration paused","Existing accounts may still sign in."]);if(s.maintenance_notice)entries.push(["Platform notice",s.maintenance_notice]);for(const n of d.notices)entries.push([n.title,n.message]);if(s.app_version||s.app_message)entries.push(["App update"+(s.app_version?" · "+s.app_version:""),s.app_message,s.app_url]);for(const [title,msg,link] of entries){const item=el("div","","platform-notice");item.append(el("strong",title),el("p",msg));if(link){try{const u=new URL(link);if(u.protocol==="https:"&&["advpro.in","www.advpro.in","advocate-office-public-free.onrender.com","play.google.com","github.com"].includes(u.hostname)){const a=el("a","View app update");if(publicHome&&u.hostname==="advocate-office-public-free.onrender.com"){u.host="advpro.in";u.port="";u.username="";u.password="";}a.href=u.href;a.rel="noopener";a.target="_blank";item.append(a);}}catch{}}target.append(item);}target.hidden=!entries.length;}catch{}}
async function support(){
 const by=id=>document.getElementById(id), form=by('supportForm');
 if(!form)return;
 const status=by('supportStatus'),list=by('myTickets'),refresh=by('careRefresh'),button=form.querySelector('button'),category=by('category'),message=by('message');
 const topic=new URLSearchParams(location.search).get('topic');
 if([...category.options].some(o=>o.value===topic))category.value=topic;
 const client=window.AOPCreateClient(url,key,{auth:{storageKey:"aop-public-classic-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 let owner=null,busy=false,epoch=0;
 function fill(name='',username='',mobile=''){
  const group=by('careAccount');
  if(!group)return;
  group.hidden=true;
  for(const [id,raw] of Object.entries({Name:name,Username:username,Mobile:mobile})){
   const field=by('care'+id);
   field.value=typeof raw==='string'?raw.trim().slice(0,150):'';
   field.parentElement.hidden=!field.value;
   if(field.value)group.hidden=false;
  }
 }
 async function account(token,turn){
  const uid=owner;
  const valid=()=>turn===epoch&&uid===owner;
  let name='',username='',mobile='';
  client.auth.getUser(token).then(({data,error})=>{
   if(!valid()||error||data?.user?.id!==uid)return;
   const u=data.user,m=u.user_metadata||{};
   name=m.display_name||m.full_name||m.name;
   mobile=m.mobile_number||u.phone;
   fill(name,username,mobile);
  }).catch(()=>{});
  try{
   const r=await fetch(url+'/functions/v1/public-username-auth',{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+token},body:JSON.stringify({action:'status'}),cache:'no-store',referrerPolicy:'no-referrer'});
   if(!r.ok)return;
   const d=await r.json();
   if(valid()){username=d.username;fill(name,username,mobile)}
  }catch{}
 }
 function clear(){epoch++;fill();owner=null;list.replaceChildren();form.reset();form.hidden=true;status.textContent='Sign in to create or view tickets. / तक्रारींसाठी साइन इन करा.'}
 client.auth.onAuthStateChange((event,s)=>{if(event==='SIGNED_OUT'||(owner&&s?.user?.id!==owner))clear()});
 window.addEventListener('pagehide',clear);
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 async function session(){
  const {data,error}=await client.auth.getSession(),s=data?.session;
  if(error||!s?.user?.id||(owner&&s.user.id!==owner)){clear();throw Error('Sign in to create or view tickets.')}
  owner=s.user.id;return s.access_token
 }
 function ref(t){return 'AP-'+String(t.id).replace(/-/g,'').slice(0,12).toUpperCase()}
 function draw(tickets){
  list.replaceChildren();
  for(const t of tickets){
   const item=el('article','','item'),state=({open:'Open · नवीन',in_progress:'In progress · कार्यवाही सुरू',resolved:'Resolved · निराकरण'})[t.status]||t.status;
   item.append(el('strong',ref(t)+' · '+state),el('p',t.category+' · '+new Date(t.created_at).toLocaleString('en-IN')),el('p',t.message),el('p',t.reply?'Reply · उत्तर — '+t.reply:'Awaiting reply · उत्तर प्रलंबित'));list.append(item);
  }
  if(!tickets.length)list.append(el('p','No previous requests. / पूर्वीच्या तक्रारी नाहीत.'));
 }
 async function run(send){
  if(busy)return;
  const text=message.value.trim(),kind=category.value;
  if(send&&!text){message.focus();return}
  const turn=epoch;
  busy=button.disabled=refresh.disabled=true;
  let saved=false;
  try{
   const token=await session();if(turn!==epoch)return;
   const previous=new Set([...list.children].map(n=>n.querySelector('strong')?.textContent.split(' ')[0]));
   if(send){
    await api('create_ticket',{category:kind,message:text},token);
    if(turn!==epoch)return;
    saved=true;message.value="";status.textContent='Ticket saved. / तक्रार नोंदवली.';
   }
   const result=await api('my_tickets',{},token);
   if(turn!==epoch)return;
   draw(result.tickets);
   if(send){
    const found=result.tickets.filter(t=>t.message===text&&t.category===kind&&!previous.has(ref(t)));
    if(found.length===1)status.textContent+=' '+ref(found[0]);
   }else{
    const d=await api('status');if(turn!==epoch)return;
    form.hidden=!d.settings.support_open;
    fill();
    if(!form.hidden)account(token,turn);
    status.textContent=form.hidden?'New tickets paused. / नवीन तक्रारी तात्पुरत्या बंद आहेत.':'Up to 3 requests per 24 hours. / २४ तासांत ३ तक्रारी.';
   }
  }catch(e){if(turn===epoch)status.textContent=saved?'Ticket saved. Refresh the list to see its number. / तक्रार नोंदवली. यादी रिफ्रेश करा.':e.message}
  finally{busy=button.disabled=refresh.disabled=false}
 }
 form.addEventListener('submit',e=>{e.preventDefault();run(true)});
 refresh.onclick=()=>run(false);
 await run(false);
}
async function showRecoveryEmail(){const target=document.getElementById("emailEntry");if(!target)return;try{const r=await fetch(url+"/functions/v1/public-email-auth",{method:"POST",headers:{"Content-Type":"application/json",apikey:key},body:'{"action":"status"}',cache:"no-store",referrerPolicy:"no-referrer"});const d=await r.json();target.hidden=!(r.ok&&d.enabled);}catch{}}
news();support();showRecoveryEmail();
})();