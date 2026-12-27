"use strict";
(()=>{
const folders=[["pleadings","Pleadings","अर्ज व दावे"],["evidence","Evidence","पुरावे"],["orders","Court Orders","न्यायालयीन आदेश"],["notices","Notices","नोटीस"],["judgments","Judgments","निकालपत्रे"],["other","Other Documents","इतर कागदपत्रे"]];
const MAX=5*1024*1024,MAX_COUNT=30,BUCKET="case-documents";
const E=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(label,fn,kind="light")=>{const b=E("button","btn "+kind,label);b.type="button";b.onclick=fn;return b};
const enc=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0)));
function decodeName(name){
 const [folder,id,exhibit,title,ext,...rest]=name.split(".");
 if(rest.length||!folders.some(f=>f[0]===folder)||!/^[0-9a-f-]{36}$/.test(id||"")||!["pdf","jpg","png"].includes(ext))return null;
 try{return {folder,id,exhibit:dec(exhibit),title:dec(title),ext}}catch{return null}
}
const nameFor=(folder,title,exhibit,ext)=>[folder,crypto.randomUUID(),enc(exhibit.trim().slice(0,30)),enc(title.trim().slice(0,70)||"Document"),ext].join(".");
async function validate(file){
 if(!file?.size||file.size>MAX)throw Error("Choose a PDF, JPG or PNG up to 5 MB.");
 const a=new Uint8Array(await file.slice(0,8).arrayBuffer());
 if(a.length>=5&&[37,80,68,70,45].every((x,i)=>a[i]===x))return {ext:"pdf",mime:"application/pdf"};
 if(a.length>=3&&a[0]===255&&a[1]===216&&a[2]===255)return {ext:"jpg",mime:"image/jpeg"};
 if(a.length===8&&[137,80,78,71,13,10,26,10].every((x,i)=>a[i]===x))return {ext:"png",mime:"image/png"};
 throw Error("Invalid file contents. Use PDF, JPG or PNG.");
}
let pdfPromise;
function pdfLib(){if(window.PDFLib)return Promise.resolve(window.PDFLib);if(!pdfPromise)pdfPromise=new Promise((resolve,reject)=>{const s=E("script");s.src="/vendor/document/pdf-lib.min.js";s.onload=()=>window.PDFLib?resolve(window.PDFLib):reject(Error("PDF engine unavailable."));s.onerror=()=>reject(Error("PDF engine unavailable."));document.head.append(s)}).catch(e=>{pdfPromise=null;throw e});return pdfPromise}
async function toPdf(file){const v=await validate(file);if(v.ext==="pdf")return file;const lib=await pdfLib(),doc=await lib.PDFDocument.create(),bytes=await file.arrayBuffer(),img=v.ext==="jpg"?await doc.embedJpg(bytes):await doc.embedPng(bytes),page=doc.addPage([595,842]),scaled=img.scaleToFit(555,802);page.drawImage(img,{x:(595-scaled.width)/2,y:(842-scaled.height)/2,width:scaled.width,height:scaled.height});return new File([await doc.save()],file.name.replace(/\.[^.]+$/,"")+".pdf",{type:"application/pdf"})}
function mount(host,record,canWrite){
 const user=window.cloud?.userId,cnr=String(record.cino||"").toUpperCase();
 if(!/^[0-9a-f-]{36}$/i.test(user||"")||!/^[A-Z0-9]{16}$/.test(cnr)){host.append(E("p","muted","A saved valid CNR is required for private documents."));return}
 const bucket=window.officeSupabase.storage.from(BUCKET),prefix=user+"/"+cnr+"/";
 let busy=false,selected="all",items=[],loaded=false,query="";
 const summary=E("div","cd-summary"),counts=E("p","", "Loading private documents…");summary.append(E("strong","","Digital Case File / डिजिटल केस फाईल"),E("span","",cnr),counts);host.append(summary);
 const status=E("p","cd-status");status.setAttribute("role","status");host.append(status);
 const actions=E("div","cd-actions"),file=E("input"),camera=E("input"),importFile=E("input");
 for(const input of [file,camera,importFile]){input.type="file";input.accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";input.hidden=true}file.multiple=importFile.multiple=true;camera.accept="image/jpeg,image/png";camera.setAttribute("capture","environment");
 const cat=E("select"),ex=E("input"),title=E("input");cat.setAttribute("aria-label","Category");ex.placeholder="Exhibit / निशाणी";ex.maxLength=30;title.placeholder="Document name (optional)";title.maxLength=70;for(const [id,en,mr] of folders){const o=E("option","",en+" / "+mr);o.value=id;cat.append(o)}
 const meta=E("div","cd-meta");for(const [label,el] of [["Category / प्रकार",cat],["Exhibit / निशाणी",ex],["Document name / नाव",title]]){let l=E("label","",label);l.append(el);meta.append(l)}
 if(canWrite()){actions.append(button("＋ Upload PDF",()=>file.click(),"gold"),button("Camera → PDF",()=>camera.click()),button("Import saved files",()=>importFile.click()),file,camera,importFile);host.append(meta,actions,E("p","muted","PDF/JPG/PNG · 5 MB each · 30 files per case. Import files saved from WhatsApp using your device's file picker."))}
 const foldersHost=E("div","cd-folders"),list=E("div","cd-docs"),search=E("input");search.type="search";search.placeholder="Search documents / कागदपत्रे शोधा";search.setAttribute("aria-label","Search case documents");host.append(foldersHost,search,list);
 const setStatus=s=>status.textContent=s;
 async function load(){const {data,error}=await bucket.list(prefix.slice(0,-1),{limit:100,sortBy:{column:"created_at",order:"desc"}});if(error)throw Error(error.message);items=(data||[]).map(o=>({...o,info:decodeName(o.name)})).filter(o=>o.id&&o.info);loaded=true;draw()}
 async function upload(blob,folder,t,e){const v=await validate(blob),name=nameFor(folder,t,e,v.ext);const {error}=await bucket.upload(prefix+name,blob,{upsert:false,contentType:v.mime,cacheControl:"0"});if(error)throw Error(error.message);return name}
 async function remove(item){const {data,error}=await bucket.remove([prefix+item.name]);if(error||!data?.length)throw Error(error?.message||"Delete failed. Refresh and retry.")}
 function work(fn){return async()=>{if(busy||!canWrite()){setStatus("Read-only or another operation is in progress.");return}busy=true;setStatus("Working… / प्रक्रिया सुरू");try{await fn();await load();setStatus("Saved / जतन झाले")}catch(e){setStatus(e.message||"Operation failed");try{await load()}catch{}}finally{busy=false}}}
 const add=work(async()=>{let batch=[...file.files,...camera.files,...importFile.files],scan=camera.files.length>0;file.value=camera.value=importFile.value="";if(!batch.length)return;await load();if(items.length+batch.length>MAX_COUNT)throw Error("Maximum 30 files per case.");if(scan)batch=await Promise.all(batch.map(toPdf));for(const f of batch)await validate(f);for(const f of batch)await upload(f,cat.value,batch.length===1&&title.value.trim()?title.value:f.name.replace(/\.[^.]+$/,""),ex.value);title.value=ex.value=""});
 file.onchange=camera.onchange=importFile.onchange=add;
 async function blobFor(item){const {data,error}=await bucket.download(prefix+item.name);if(error||!data)throw Error(error?.message||"Download failed");return data}
 const filename=i=>i.info.title+"."+i.info.ext;
 function draw(){
   const total=items.reduce((sum,x)=>sum+Number(x.metadata?.size||0),0);counts.textContent=items.length+" Documents · "+folders.length+" Folders · "+(total/1048576).toFixed(1)+" MB";
   foldersHost.replaceChildren();for(const [id,en,mr] of [["all","All documents","सर्व कागदपत्रे"],...folders]){
     const b=E("button","cd-folder"+(selected===id?" active":""));b.type="button";b.append(E("span","cd-folder-icon","📁"),E("strong","",en),E("small","",mr),E("span","cd-count",String(id==="all"?items.length:items.filter(x=>x.info.folder===id).length)));b.onclick=()=>{selected=id;if(id!=="all")cat.value=id;draw()};foldersHost.append(b)
   }
   list.replaceChildren();const visible=items.filter(x=>(selected==="all"||x.info.folder===selected)&&[x.info.title,x.info.exhibit].join(" ").toLowerCase().includes(query));if(!visible.length)list.append(E("p","muted",loaded?"No matching documents / कागदपत्रे नाहीत":"Loading…"));
   for(const item of visible){
     const row=E("div","cd-file"),info=item.info,tools=E("div","cd-actions"),out=E("div","cd-result");row.append(E("strong","",filename(item)),E("small","",folders.find(f=>f[0]===info.folder)[1]+(info.exhibit?" · Exhibit "+info.exhibit:"")+" · "+Math.ceil(Number(item.metadata?.size||0)/1024)+" KB"),tools,out);
     async function link(download){out.replaceChildren();try{const {data,error}=await bucket.createSignedUrl(prefix+item.name,60,download?{download:filename(item)}:{});if(error||!data?.signedUrl)throw Error(error?.message||"Could not open document");const a=E("a","btn gold",download?"Download now":"Open document");a.href=data.signedUrl;a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";a.target=/Android/i.test(navigator.userAgent)?"_self":"_blank";out.append(a);if(!download&&!/Android/i.test(navigator.userAgent)){const frame=E(info.ext==="pdf"?"iframe":"img","cd-preview");frame.src=data.signedUrl;frame.title=filename(item);frame.referrerPolicy="no-referrer";out.append(frame)}setTimeout(()=>a.remove(),60000)}catch(e){setStatus(e.message)}}
     tools.append(button("View",()=>link(false)),button("Download",()=>link(true)),button("Share",async()=>{try{const blob=await blobFor(item),f=new File([blob],filename(item),{type:blob.type});if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f],title:f.name});else{setStatus("Download and attach the file in WhatsApp or your sharing app.");await link(true)}}catch(e){if(e.name!=="AbortError")setStatus(e.message)}}));
     if(canWrite()){
       if(item.id)tools.append(button("Client portal / अशील",async()=>{
         if(busy||!canWrite()||window.cloud?.userId!==user)return;
         const id=await window.AOPDialog.prompt("Enter the client’s receiving ID. Check the ID independently before sharing.","");
         if(!id)return;
         const recipient_id=id.trim().toLowerCase();
         if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(recipient_id)||recipient_id===user){setStatus("Enter a different valid account ID.");return}
         const brief=filename(item);
         if(!await window.AOPDialog.confirm("Share this file for 7 days? / फाइल ७ दिवसांसाठी शेअर करायची?\n"+brief+"\nCNR "+cnr+" · Exhibit "+(info.exhibit||"—")+" · "+info.folder+"\nRecipient "+recipient_id+"\nThe recipient can save a copy. Revoke future access in Client portal. Saved copies cannot be recalled."))return;
         if(!row.isConnected||busy||!canWrite()||window.cloud?.userId!==user)return;
         busy=true;
         try{
          const {error}=await window.officeSupabase.from("case_brief_shares").insert({recipient_id,brief,document_id:item.id,document_path:prefix+item.name});
          if(error)throw error;
          setStatus("Shared for 7 days. Manage access in Client portal.")
         }catch{setStatus("Share unconfirmed. Check Client portal before retrying.")}
         finally{busy=false}
       },"gold"));
       const replace=E("input");replace.type="file";replace.accept=file.accept;replace.hidden=true;replace.onchange=work(async()=>{const f=replace.files[0];replace.value="";if(!f)return;if(!await window.AOPDialog.confirm("Replace this document?"))return;await upload(f,info.folder,info.title,info.exhibit);await remove(item)});
       tools.append(button("Replace",()=>replace.click()),replace,button("Rename",()=>{out.replaceChildren();const field=E("input");field.value=info.title;field.maxLength=70;field.setAttribute("aria-label","New document name");out.append(field,button("Save name",work(async()=>{if(!field.value.trim())throw Error("Enter a name.");const blob=await blobFor(item);await upload(blob,info.folder,field.value,info.exhibit);await remove(item)}),"gold"))}),button("Delete",work(async()=>{if(await window.AOPDialog.confirm("Permanently delete this document?"))await remove(item)}),"danger"))
     }list.append(row)
   }
 }
 search.oninput=()=>{query=search.value.trim().toLowerCase();draw()};draw();load().catch(e=>setStatus(e.message||"Could not load documents"));
}
window.AOPCaseDocuments={mount};
})();