(()=>{'use strict';
const root=document.getElementById('nativeDailyReminder');if(!root)return;
const enable=document.getElementById('dailyReminderEnable'),disable=document.getElementById('dailyReminderDisable'),test=document.getElementById('dailyReminderTest'),state=document.getElementById('dailyReminderState'),controls=document.getElementById('dailyReminderControls');
const native=navigator.userAgent.includes('AdvProDailyReminder/1');
const endpoint='https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/native-daily-reminders',key='sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42';
const say=s=>state.textContent=s;
if(!native){controls.hidden=true;say('Available in the Android app version 2.4.7 or later. / नवीन Android APK आवश्यक.');return}
let result=null;
function command(action){if(window.aopOfficeReady!==true||document.body.classList.contains('locked'))return;location.href='advpro://reminders/'+action}
enable.onclick=()=>command('enable');disable.onclick=()=>command('disable');test.onclick=()=>command('test');
window.AOPNativeReminderState=(enabled,permission,busy)=>{
 if(typeof enabled!=='boolean'||typeof permission!=='boolean'||typeof busy!=='boolean')return;
 enable.disabled=busy||(enabled&&permission);disable.disabled=busy||!enabled;test.disabled=busy||!enabled||!permission;
 if(busy)say('Connecting your device… / डिव्हाइस जोडत आहे…');
 else if(enabled&&permission)say('Enabled · Daily at about 7:00 AM IST / दररोज सकाळी सूचना');
 else if(enabled)say('Reminders registered. Allow notifications in Android Settings.');
 else say('Off · Enable to receive daily case and pending-task alerts. / सूचना सुरू करा');
};
window.AOPNativeReminderEnroll=(deviceToken,request)=>{
 if(window.aopOfficeReady!==true||document.body.classList.contains('locked')||!window.cloud?.userId||!window.officeSupabase||! /^[A-Za-z0-9_-]{43}$/.test(deviceToken)||! /^[0-9a-f-]{36}$/i.test(request)||result?.state==='pending')return false;
 const owner=window.cloud.userId;result={request,state:'pending'};
 (async()=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
 try{const {data,error}=await window.officeSupabase.auth.getSession();if(error||!data.session||data.session.user.id!==owner)throw Error('Sign in again');
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'enroll',deviceToken}),cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal});
 const body=await r.json();if(!r.ok||body.ok!==true||window.cloud?.userId!==owner)throw Error('Registration failed');
 if(result?.request===request)result.state='ok';
 }catch{if(result?.request===request)result.state='failed'}finally{clearTimeout(timer)}})();return true
};
window.AOPNativeReminderEnrollmentResult=request=>{if(!result||result.request!==request)return 'failed';const s=result.state;if(s!=='pending')result=null;return s};
controls.hidden=false;say('Checking device notification permission…');
})();
