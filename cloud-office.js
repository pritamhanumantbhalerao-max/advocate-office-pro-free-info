"use strict";
(async()=>{
 const supabase=window.officeSupabase, notice=document.getElementById('loadingNotice');
 try{
  const {data:auth,error:authError}=await supabase.auth.getUser();
  if(authError||!auth.user||!(await window.verifiedSession())){location.replace(navigator.userAgent.includes('AdvProDocumentNative/1')?'/login.html?mode=reauth':'/login.html');return;}
  const user=auth.user, uid=user.id;
  // Old verified users retain their records and can choose a username without another OTP.
  window.usernameStatus().then(s=>{const link=document.getElementById('usernameSetup');if(link)link.hidden=!!s.username;}).catch(()=>{});
  let {data:row,error}=await supabase.from('practice_state').select('data,revision').eq('user_id',uid).maybeSingle();
  if(error)throw error;
  if(!row){const data=window.blankOffice();data.settings.name=String(user.user_metadata?.display_name||'').slice(0,150);
   const insert=await supabase.from('practice_state').insert({user_id:uid,data}).select('data,revision').single();
   if(insert.error){if(insert.error.code!=='23505')throw insert.error;const existing=await supabase.from('practice_state').select('data,revision').eq('user_id',uid).single();if(existing.error)throw existing.error;row=existing.data;}else row=insert.data;
  }
  window.cloud={data:row.data,revision:row.revision,userId:uid,registrationMobile:String(user.user_metadata?.mobile_number||user.phone||'').slice(0,40),canWrite:true,permission:'owner',access:'active',admin:false};
  window.saveOfficeState=async(data,revision)=>{
   if(JSON.stringify(data).length>1900000)throw Error('Office data exceeds storage limit. Export a backup and reduce large entries.');
   const result=await supabase.from('practice_state').update({data,revision:revision+1,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('revision',revision).select('revision').maybeSingle();
   if(result.error)throw result.error;if(!result.data)throw Error('This office was changed on another device. Export Backup, then reload to avoid overwriting changes.');return result.data;
  };
  supabase.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session&&session.user.id!==uid)){document.body.classList.add('locked');location.replace('/login.html')}});
  window.aopOfficeReady=false;
  const loadError=()=>{notice.textContent='Unable to initialize your office. Refresh to try again.';document.getElementById('loadingActions').hidden=false;};
  const script=document.createElement('script');script.src='/office-core.js?v=invoice-pdf-1';
  script.onload=()=>{if(window.aopOfficeReady===true){document.body.classList.remove('locked');notice.hidden=true;}else loadError();};
  script.onerror=loadError;document.body.append(script);
 }catch(e){notice.textContent='Unable to load your private office: '+(e.message||'Please try again.');document.getElementById('loadingActions').hidden=false;}
})();





