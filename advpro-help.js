(()=>{
'use strict';
const host=document.getElementById('careHome'),office=document.getElementById('dashboard'),picker=document.getElementById('aopSecondaryLanguage');
const questions=[
['login','Password reset|पासवर्ड विसरलात?|पासवर्ड भूल गए?', 'On Sign In, choose Forgot password and use your linked, verified recovery email. If none is linked, automatic reset is unavailable. Never share codes.|Sign In वर Forgot password निवडा. खात्याशी जोडलेला सत्यापित ईमेल वापरा. तो नसल्यास आपोआप पासवर्ड बदलता येत नाही. कुणालाही कोड देऊ नका.|Sign In पर Forgot password चुनें। खाते से जुड़ा सत्यापित ईमेल इस्तेमाल करें। इसके बिना पासवर्ड अपने आप रीसेट नहीं होगा। कोड किसी को न दें।','login password reset forgot signin पासवर्ड लॉगिन visarlo विसर भूल साइन'],
['features','Find a case|केस कशी शोधू?|केस कैसे खोजें?', 'Open My Cases and search by party name. To import cases, select your eCourts export under eCourts Import.|My Cases मध्ये पक्षकाराचं नाव शोधा. केस आयात करण्यासाठी eCourts Import मध्ये निर्यात केलेली फाइल निवडा.|My Cases में पक्षकार का नाम खोजें। केस लाने के लिए eCourts Import में निर्यात की गई फाइल चुनें।','case client party import ecourts केस प्रकरण पक्षकार आयात मुकदमा'],
['features','Court dates|सुनावणीची तारीख|पेशी की तारीख','On Smart Court Board choose Today or Tomorrow. Tap the case count to see the list. Verify dates with the court.|Smart Court Board वर Today किंवा Tomorrow निवडा. यादीसाठी केसच्या संख्येवर टॅप करा. तारीख न्यायालयाकडून तपासा.|Smart Court Board पर Today या Tomorrow चुनें। सूची के लिए केस की संख्या दबाएँ। तारीख अदालत से जाँचें।','hearing board calendar date tomorrow today court udya aaj sunavani तारीख तारखा सुनावणी पेशी कोर्ट उद्या आज tarikh'],
['billing','Wallet entries|जमा आणि खर्च|जमा और खर्च','In Office Wallet select the date and Add receipt or Add expense. Check the category, amount and cash or bank account before saving.|Office Wallet मध्ये तारीख निवडा. Add receipt किंवा Add expense दाबा. प्रकार, रक्कम आणि रोख किंवा बँक खातं तपासून जतन करा.|Office Wallet में तारीख चुनें। Add receipt या Add expense दबाएँ। श्रेणी, रकम और नकद या बैंक जाँचकर सेव करें।','wallet receipt expense cash bank jama kharch वॉलेट खर्च जमा बँक बैंक पैसे रकम'],
['bug','Invoice PDF|बिलाची पीडीएफ|बिल की पीडीएफ','Open a saved invoice and check the preview. Choose PDF or Share. If WhatsApp does not open, save the PDF and attach it as a document. Confirm the recipient.|Invoices मधून बिल उघडून तपासा. PDF किंवा Share निवडा. WhatsApp उघडत नसल्यास पीडीएफ जतन करून Document म्हणून जोडा. पाठवण्याआधी नंबर तपासा.|Invoices में बिल खोलकर जाँचें। PDF या Share चुनें। WhatsApp न खुले तो पीडीएफ सेव करके Document के रूप में जोड़ें। भेजने से पहले नंबर जाँचें।','invoice pdf share download whatsapp bill invoicepdf pathva बिल पीडीएफ इनव्हॉइस डाउनलोड शेअर भेज'],
['billing','Subscription|सदस्यत्व|सदस्यता','Check Account for your plan status. If payment was deducted but access is missing, avoid paying twice. Open a Billing ticket without payment credentials.|Account मध्ये सदस्यत्व तपासा. पैसे वजा होऊनही सेवा सुरू नसेल तर पुन्हा पैसे भरू नका. Billing तक्रार नोंदवा. पिन किंवा कार्ड माहिती देऊ नका.|Account में सदस्यता देखें। पैसा कटने के बाद भी सेवा शुरू न हो तो दोबारा भुगतान न करें। Billing टिकट बनाएँ। पिन या कार्ड की जानकारी न भेजें।','subscription trial plan billing razorpay payment सदस्यत्व सदस्यता पेमेंट भुगतान शुल्क सबस्क्रिप्शन'],
['bug','App not opening|अ‍ॅप उघडत नाही|ऐप नहीं खुल रहा','Check internet access and tap Retry. If the screen still freezes, reopen the app. Do not clear storage or uninstall before checking your backup.|इंटरनेट तपासून Retry दाबा. स्क्रीन अडकल्यास अ‍ॅप पुन्हा उघडा. बॅकअप तपासल्याशिवाय स्टोरेज साफ करू नका किंवा अ‍ॅप काढू नका.|इंटरनेट जाँचकर Retry दबाएँ। स्क्रीन अटके तो ऐप फिर खोलें। बैकअप जाँचे बिना स्टोरेज साफ न करें और ऐप न हटाएँ।','slow hang freeze blink loading error retry technical open opening internet chalat chalu adak चालत लोड हँग उघड त्रुटी अडक खुल धीमा चालू'],
['features','Back up data|बॅकअप कसा घ्यायचा?|बैकअप कैसे लें?', 'Open Settings → Backup & Restore → Download Backup. Keep the JSON file private. Do not send it to support.|Settings → Backup & Restore → Download Backup निवडा. JSON फाइल सुरक्षित ठेवा. सपोर्टला ती पाठवू नका.|Settings → Backup & Restore → Download Backup चुनें। JSON फाइल सुरक्षित रखें। इसे सपोर्ट पर न भेजें।','backup restore json बॅकअप बैकअप डेटा'],
['other','Track a request|तक्रारीची स्थिती|शिकायत की स्थिति','Sign in and open Help & support. Find the ticket number under My support requests. Refresh the list to see replies.|साइन इन करून Help & support उघडा. My support requests मध्ये तिकीट क्रमांक पाहा. उत्तरासाठी यादी रिफ्रेश करा.|साइन इन करके Help & support खोलें। My support requests में टिकट नंबर देखें। जवाब के लिए सूची रीफ्रेश करें।','ticket takrar complaint status help तक्रार स्थिती तिकीट टिकट शिकायत मदद उत्तर']
];
const el=(tag,str,cls)=>{const n=document.createElement(tag);if(str)n.textContent=str;if(cls)n.className=cls;return n};
const lang=el('select');lang.setAttribute('aria-label','Language / भाषा');
['English','मराठी','हिन्दी'].forEach((s,i)=>lang.add(new Option(s,['en','mr','hi'][i])));
const requested=host?new URLSearchParams(location.search).get('lang'):null;
lang.value=['mr','hi','en'].includes(requested)?requested:picker?.value==='hi'?'hi':picker?.value==='mr'?'mr':'en';
const tr=s=>s.split('|')[lang.selectedIndex],panel=el(host?'section':'dialog'),bar=el('div',null,'ah-bar'),body=el('div',null,'ah-body'),list=el('div',null,'ah-grid'),box=el('form'),input=el('input'),go=el('button','→'),answer=el('div',null,'ah-answer'),link=el('a'),note=el('small'),open=el('button'),close=el('button','×');
panel.id='advHelp';panel.setAttribute('aria-label','AdvPro Help');bar.append(el('strong','AdvPro Help'),lang);
answer.setAttribute('role','status');answer.hidden=true;input.type='search';input.maxLength=140;input.autocomplete='off';input.spellcheck=false;box.append(input,go);body.append(box,answer,list,note,link);panel.append(bar,body);
let chosen=-1;
function show(i){
 chosen=i;answer.replaceChildren();answer.hidden=i===-1;
 if(i>=0)answer.append(el('strong',tr(questions[i][1])),el('p',tr(questions[i][2])));
 if(i===-2)answer.textContent=tr('Choose a topic or open a support ticket.|विषय निवडा किंवा तक्रार नोंदवा.|विषय चुनें या टिकट बनाएँ।');
 for(const [j,b] of [...list.children].entries())b.setAttribute('aria-pressed',String(i===j));
 link.href=host?'#careTickets':'/support.html?lang='+lang.value+'&topic='+(questions[i]?.[0]||'other')+'#careTickets';
 body.scrollTop=0;
}
function render(){
 panel.lang=lang.value;
 input.placeholder=tr('Ask about the app|अ‍ॅपबद्दल विचारा|ऐप के बारे में पूछें');input.setAttribute('aria-label',input.placeholder);
 go.setAttribute('aria-label',tr('Search|शोधा|खोजें'));close.setAttribute('aria-label',tr('Close|बंद करा|बंद करें'));
 note.textContent=tr('Answers are matched on this device. Keep client details, passwords and OTPs private.|उत्तरांचा शोध याच डिव्हाइसवर होतो. पक्षकारांची माहिती, पासवर्ड किंवा OTP लिहू नका.|जवाब इसी डिवाइस पर खोजे जाते हैं। पक्षकार की जानकारी, पासवर्ड और OTP न लिखें।');
 link.textContent=tr('Create or track a ticket|तक्रार नोंदवा किंवा स्थिती पाहा|शिकायत दर्ज करें या स्थिति देखें');
 list.replaceChildren();questions.forEach((q,i)=>{const b=el('button',tr(q[1]));b.type='button';b.onclick=()=>{input.value='';show(i)};list.append(b)});
 open.setAttribute('aria-label',tr('Help and support|मदत आणि सहाय्य|सहायता'));open.title=open.getAttribute('aria-label');
 show(chosen);
}
box.onsubmit=e=>{
 e.preventDefault();const terms=input.value.toLowerCase().normalize().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w.length>1);
 let score=0,index=-2;
 questions.forEach((row,i)=>{let n=0;for(const token of row[3].normalize().split(' '))if(terms.some(w=>w===token||(token.length>=3&&w.startsWith(token))))n+=token.length;
 if(n>score){score=n;index=i}});
 show(index);input.value='';input.blur()
};
lang.onchange=render;picker?.addEventListener('change',()=>{if(['en','mr','hi'].includes(picker.value)){lang.value=picker.value;render()}});
if(host){
 host.append(panel);link.onclick=()=>{if(chosen>=0)document.getElementById('category').value=questions[chosen][0]};
}else{
 open.id='advHelpOpen';open.type='button';open.textContent='?';close.type='button';bar.append(close);
 if(office)open.className='ah-office';
 document.body.append(open,panel);
 open.onclick=()=>{if(typeof panel.showModal!=='function'){location.assign('/support.html');return}panel.showModal();close.focus()};
 close.onclick=()=>panel.close();panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
 panel.addEventListener('close',()=>{input.value='';show(-1);open.focus({preventScroll:true})});
}
render();
})();
