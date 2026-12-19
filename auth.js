"use strict";
const supabase = window.AOPCreateClient("https://bucwzyettrqfudcmmzlt.supabase.co","sb_publishable_ZY1D0FpfdxTaQX6xSM-_FA_3cdYgi42",{auth:{storageKey:"aop-public-classic-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}});
window.officeSupabase=supabase;
const blankOffice=()=>({invoices:[],clients:[],ecourtCases:[],dailyReceipts:[],officeExpenses:[],officeRegister:[],officeDocuments:[],invoiceSeq:{},settings:{}});
const base=location.origin;
const isLogin=!!document.getElementById('authForm');
if(isLogin){
 const $=id=>document.getElementById(id);let mode='login',busy=false,recovery=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
 const message=(s,error=false)=>{$('message').textContent=s;$('message').classList.toggle('error',error)};
 function setMode(m){mode=m;$('nameField').hidden=m!=='register';$('fullName').required=m==='register';$('emailField').hidden=m==='recover';$('email').required=m!=='recover';$('passwordField').hidden=m==='forgot';$('password').required=m!=='forgot';$('password').autocomplete=m==='login'?'current-password':'new-password';$('password').value='';$('modes').hidden=m==='forgot'||m==='recover';$('loginMode').setAttribute('aria-pressed',String(m==='login'));$('registerMode').setAttribute('aria-pressed',String(m==='register'));$('forgot').hidden=m!=='login';$('backLogin').hidden=m!=='forgot';$('formTitle').textContent={login:'Sign in to your office',register:'Create your free account',forgot:'Reset your password',recover:'Choose a new password'}[m];$('submitButton').textContent={login:'Sign In',register:'Create free account',forgot:'Send reset email',recover:'Save new password'}[m];message('')}
 $('loginMode').onclick=()=>setMode('login');$('registerMode').onclick=()=>setMode('register');$('forgot').onclick=()=>setMode('forgot');$('backLogin').onclick=()=>setMode('login');$('showPassword').onchange=()=>{$('password').type=$('showPassword').checked?'text':'password'};
 $('authForm').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('submitButton').disabled=true;message('Please wait…');try{const email=$('email').value.trim(),password=$('password').value;let result;
 if(mode==='register'){result=await supabase.auth.signUp({email,password,options:{data:{display_name:$('fullName').value.trim()},emailRedirectTo:base+'/'}});if(result.error)throw result.error;if(result.data.session){location.replace('/office.html');return;}setMode('login');message('Check your email to confirm your account, then sign in. If no email arrives, check Spam.');}
 else if(mode==='forgot'){result=await supabase.auth.resetPasswordForEmail(email,{redirectTo:base+'/'});if(result.error)throw result.error;message('If an account exists, a password reset email will be sent.');}
 else if(mode==='recover'){result=await supabase.auth.updateUser({password});if(result.error)throw result.error;recovery=false;location.replace('/office.html');}
 else{result=await supabase.auth.signInWithPassword({email,password});if(result.error)throw result.error;location.replace('/office.html');}
 }catch(err){message(err.message||'Unable to connect. Please try again.',true)}finally{busy=false;$('submitButton').disabled=false}};
 supabase.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){recovery=true;setMode('recover')}else if(event==='INITIAL_SESSION'&&session&&!recovery){location.replace('/office.html')}});
 if(recovery)setMode('recover');
 if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
