const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs');
const url='http://127.0.0.1:8765';
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const context=await browser.newContext({reducedMotion:'reduce'});
const p=await context.newPage();p.setDefaultTimeout(6500);
let failures=0;
p.on('pageerror',e=>{console.log('browser error',e.message);failures++});
const check=async(name,fn)=>{try{await fn();console.log('PASS',name)}catch(e){console.log('FAIL',name,e.message.slice(0,400));failures++}};
const click=s=>p.locator(s).first().click(),visible=s=>p.locator(s).first().waitFor({state:'visible'});
const cnr='MHTE000000000001',data={settings:{name:'नमुना कार्यालय',feeReceiptMode:'off'},ecourtCases:[{cino:cnr,petparty_name:'Demo',resparty_name:'Sample',date_next_list:'2027-02-10',establishment_name:'Test Court'}],clients:[],invoices:[{id:'test',number:'B1',client:'Demo',items:[],date:'2026-12-27',total:500,received:100,due:400}],officeExpenses:[{p3ExpenseId:'demo',amount:50,description:'Courier',date:'2026-12-27'}],legalWorkspaceV1:{financeLinks:[{id:cnr,items:['invoice:test','expense:demo']}]}};
await context.route('**/*',route=>{
 const u=new URL(route.request().url());if(u.origin!==url)return route.abort();
 if(u.pathname==='/cloud-office.js')return route.fulfill({contentType:'application/javascript',body:'window.cloud='+JSON.stringify({data,permission:'owner',userId:'demo',canWrite:true,revision:1})+';window.saveOfficeState=async(d,r)=>{window.testSave=d;return {revision:r+1}};const scriptQA=document.createElement("script");scriptQA.src="/office-core.js";scriptQA.onload=()=>{if(window.aopOfficeReady)document.body.classList.remove("locked")};document.body.append(scriptQA)'});
 if(['/auth.js','/platform.js','/subscription-ui.js','/push-device.js','/native-reminders.js'].includes(u.pathname))return route.fulfill({contentType:'application/javascript',body:''});
 return route.continue()
});
await p.goto(url+'/office.html');await visible('#premiumOpenCases');
async function fit(){const extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(extra<=1,'horizontal overflow '+extra)}
for(const width of [320,390,768,1366])await check('layout '+width,async()=>{
 await p.setViewportSize({width,height:844});
 await fit();
 assert.equal(await p.locator('.smart-metrics button:visible').count(),3);
 assert.equal(await p.locator('.mobile-nav button:visible').count(),width<=760?5:0);
 assert.equal(await p.locator('#smartDue').evaluate(e=>getComputedStyle(e).fontSize),'0px');
});
await p.setViewportSize({width:390,height:844});
const nav=id=>click('.mobile-nav [data-tab="'+id+'"]');
for(const id of ['wallet','settings','caseList'])await check(id,async()=>{await nav(id);await visible('#'+id);await fit()});
await check('Calendar',async()=>{await click('#caseCalendarView');await visible('#calendarMonthMode');await fit();await click('#caseListView')});
await check('Tools',async()=>{await click('#mobileMore');await click('#royalTools');await visible('#homeLegalGrid')});
for(const id of ['dashOpenInvoices','dashOpenClients','premiumNewBill'])await check(id,async()=>{await nav('dashboard');await click('#'+id);await fit()});
await check('linked fee edit',async()=>{
 await nav('caseList');await p.getByRole('button',{name:/Case file \/ /}).first().click();
 await p.getByRole('button',{name:'Profit & loss'}).click();await p.getByRole('button',{name:/Edit fee/}).click();
 await p.fill('input[name=figure]','250');await click('#legalToolContent button[type=submit]');await click('.aop-app-dialog-ok');
 await p.waitForFunction(()=>window.testSave?.invoices[0].due===250)
});
await nav('dashboard');await click('#homeLegalGrid [data-tab=documentStudio]');await visible('#ds-files input, #ds-files + *, #ds-scanPanel');
for(const [lang,word] of [['eng','COURT NOTICE'],['mar','न्यायालय']])await check('OCR '+lang,async()=>{
 const png=await p.evaluate(text=>{const c=document.createElement('canvas');c.width=1200;c.height=420;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,1200,420);x.font='90px sans-serif';x.fillStyle='black';x.fillText(text,160,230);return c.toDataURL().split(',')[1]},word);
 await p.setInputFiles('#ds-files',{name:lang+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await p.selectOption('#ds-lang',lang);await click('#ds-ocr');await p.waitForFunction(()=>document.querySelector('#ds-status').textContent.includes('OCR complete'),null,{timeout:25000});
 const result=await p.inputValue('#ds-text');console.log('synthetic OCR',result.slice(0,60));assert(result.includes(word));
});
await check('multiscan PDF',async()=>{await click('#ds-make');await visible('#ds-result');const pages=await p.evaluate(async()=>{let i=JSON.parse(window.aopDocumentExportInfo()),b='';for(let n=0;n<i.length;n+=65536)b+=window.aopDocumentExportChunk(i.token,n,Math.min(65536,i.length-n));return (await PDFLib.PDFDocument.load(b)).getPageCount()});assert.equal(pages,2)});
await check('offline',async()=>{
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;let c=await caches.open('aop-brief-shell-v1');await c.addAll(['/case-offline.html','/brief-vault.js']);let v=window.AOPBriefVault;localStorage.setItem(v.storageKey,await v.seal('नमुना','test-fixture-abcdef'))});
 await context.setOffline(true);await p.goto(url+'/case-offline.html');await p.fill('#briefPass','test-fixture-abcdef');await click('#openBrief');await p.getByText('नमुना',{exact:true}).waitFor();await click('#lockBrief');assert.equal(await p.textContent('#briefContent'),'')
});
if(failures)process.exitCode=1;
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
