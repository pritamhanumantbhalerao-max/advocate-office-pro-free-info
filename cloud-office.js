"use strict";
(async()=>{
 const supabase=window.officeSupabase, notice=document.getElementById('loadingNotice');
 try{
  const android=navigator.userAgent.includes('AdvProDocumentNative/1');
  const resume=android&&new URLSearchParams(location.search).get('resume')==='1';
  const signIn=()=>location.replace(android?'/login.html?mode=reauth':'/login.html');
  // The launch hint is not proof of identity. Gate all practice reads on both server checks.
  let account;
  async function verify(){
   const [{data,error},verified,status]=await Promise.all([
    supabase.auth.getUser(),window.verifiedSession(),resume?window.usernameStatus():null
   ]);
   account=status;
   if(error||!data?.user||!verified)return null;
   const current=await supabase.auth.getSession();
   if(current.error||current.data.session?.user?.id!==data.user.id)return null;
   return data.user;
  }
  let timer,user;
  try{
   user=resume?await Promise.race([verify(),new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('Session check timed out')),12000);
   })]):await verify();
  }catch(e){if(!resume)throw e;signIn();return}finally{clearTimeout(timer)}
  if(!user){signIn();return}
  if(resume&&!account?.username){location.replace('/login.html?convert=1');return}
  const uid=user.id;
  const permitted=await window.AOPEntitlement.start(supabase,uid);
  if(!permitted)return;
  // Existing verified users without a username can set one from Account.
  (resume?Promise.resolve(account):window.usernameStatus()).then(s=>{const link=document.getElementById('usernameSetup');if(link)link.hidden=!!s.username;}).catch(()=>{});
  let {data:row,error}=await supabase.from('practice_state').select('data,revision').eq('user_id',uid).maybeSingle();
  if(error)throw error;
  if(!permitted())return;
  if(!row){const data=window.blankOffice();data.settings.name=String(user.user_metadata?.display_name||'').slice(0,150);
   const insert=await supabase.from('practice_state').insert({user_id:uid,data}).select('data,revision').single();
   if(insert.error){if(insert.error.code!=='23505')throw insert.error;const existing=await supabase.from('practice_state').select('data,revision').eq('user_id',uid).single();if(existing.error)throw existing.error;row=existing.data;}else row=insert.data;
  }
  const active=await supabase.auth.getSession();
  if(active.error||active.data.session?.user?.id!==uid){signIn();return}
  if(!permitted())return;
  window.cloud={data:row.data,revision:row.revision,userId:uid,registrationMobile:String(user.user_metadata?.mobile_number||user.phone||'').slice(0,40),canWrite:true,permission:'owner',access:'active',admin:false};
  window.saveOfficeState=async(data,revision)=>{
   if(!permitted())throw Error("Subscription check required.");
   if(JSON.stringify(data).length>1900000)throw Error('Office data exceeds storage limit. Export a backup and reduce large entries.');
   const result=await supabase.from('practice_state').update({data,revision:revision+1,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('revision',revision).select('revision').maybeSingle();
   if(result.error)throw result.error;if(!result.data)throw Error('This office was changed on another device. Export Backup, then reload to avoid overwriting changes.');return result.data;
  };
  let ended=false;
  supabase.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session&&session.user.id!==uid)){ended=true;document.body.classList.add('locked');signIn()}});
  window.aopOfficeReady=false;
  const loadError=()=>{notice.textContent='Unable to initialize your office. Refresh to try again.';document.getElementById('loadingActions').hidden=false;};
  const script=document.createElement('script');script.src='/office-core.js?v=smooth-1';
  script.onload=()=>{if(ended||!permitted())return;if(window.aopOfficeReady===true){document.body.classList.remove('locked');notice.hidden=true;}else loadError();};
  script.onerror=loadError;document.body.append(script);
 }catch(e){notice.textContent='Unable to load your private office: '+(e.message||'Please try again.');document.getElementById('loadingActions').hidden=false;}
})();





