const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;
class El {
 constructor(tag){Object.assign(this,{tag,isConnected:true,style:{},children:[],value:"",textContent:"",dataset:{},classList:{add(){},toggle(){}}})}
 append(...a){for(const x of a){x.parentElement=this;this.children.push(x)}}
 prepend(x){this.children.unshift(x)}
 replaceChildren(...a){this.children=[];this.append(...a)}
 all(){return [this,...this.children.flatMap(x=>x.all())]}
 querySelector(s){return this.all().find(x=>x.className===s.slice(1))}
 querySelectorAll(){return []}
 remove(){} setAttribute(){} addEventListener(){} dispatchEvent(){} scrollIntoView(){} focus(){} reportValidity(){return true}
}
const el=tag=>new El(tag),h=el('main'),nodes={legalWorkspace:el(),legalCatalog:el(),legalToolContent:h,legalSelected:el(),legalStatus:el(),homeLegalGrid:el()};
const byId=id=>nodes[id]||h.all().find(x=>x.id===id);
global.document={createElement:el,createTextNode:el,getElementById:byId};
global.cloud={permission:'owner'};global.AOPDialog={confirm:async()=>true};
global.v6CaseTimeline=()=>el('details');
const root='../';
for(const name of ['case-search','legal-tools'])require('./'+root+name+'.js');
const a={cino:"MHTE000000000001",petparty_name:"अजय",resparty_name:"John",date_next_list:"2027-01-08",establishment_name:"Test Court"},b={cino:"MHTE000000000002"};
const db={ecourtCases:[a,b],settings:{name:"Test"},clients:[],invoices:[{id:'inv1',number:'B1',total:50000,received:35000,due:15000}],officeExpenses:[{amount:7500,description:'Courier',date:'2026-12-27',account:'Cash'}],legalWorkspaceV1:{evidence:[{id:"other",title:"Other File",caseRef:b.cino}]}};
const api=AOPLegalTools;
let saves=0,failSave=false;
// Exercise the shipped save path with a local queue. No network or real receipts.
const core=fs.readFileSync(require.resolve("../office-core.js"),"utf8");
const part=(a,b)=>{const i=core.indexOf(a),j=core.indexOf(b,i);assert(i>=0&&j>i);return core.slice(i,j)};
let writes=0;
const saveCaseFinance=new Function("db","save",`
 const writable=true,failed=false,editingInvoiceId=null,queue=Promise.resolve(),feeMode=()=>"off";
 let feePaymentBusy=false;
 function cashRender(){}function renderInvoices(){}function renderDashboard(){}
 ${core.match(/function feeRound.*$/m)[0]}
 ${core.match(/function reminderDateValid.*$/m)[0]}
 ${part("function feeReceiptEvent(","function feeReceiptText(")}
 ${part("async function saveCaseFinance(","async function recordPayment(")}
 return saveCaseFinance;
`)(db,()=>writes++);
api.start({saveCaseFinance,getData:()=>db,canWrite:true,canSave:()=>true,today:()=>"2026-12-27",persist:async()=>!failSave&&!!++saves,navigateTool:api.setTool});
const click=async t=>{const btn=h.all().find(x=>x.tag==='button'&&x.textContent.startsWith(t));assert(btn,t);await btn.onclick()};
const txt=()=>h.all().map(x=>x.textContent).join(' ');
const field=k=>byId('legalEdit-'+k);
async function add(tab,values={},valid=true){
 const prev=saves;await click(tab);await click('+ New');assert(field('caseRef').readOnly);
 for(const [k,v] of Object.entries({title:"sample",...values}))field(k).value=v;
 if(values.kind){await click('Auto-fill');assert(field('body').value.includes('अजय'));assert(!field('body').value.includes("Private question"))}
 await h.all().find(x=>x.tag==='form').onsubmit({preventDefault(){}});
 assert.equal(saves,prev+Number(valid),nodes.legalStatus.textContent);
 if(!valid)await click('Cancel')
}
(async()=>{
 api.openFile(a);
 await add("Witness",{number:'PW-1'});
 await add("Cross examination",{date:"2026-12-27",witness:'PW-1',questions:'Private question'});
 await add("Roznama",{date:"2026-12-27",proceedings:"Evidence",next:"2026-01-01"},false);
 await add("Roznama",{date:"2026-12-27",proceedings:"Evidence",next:"2027-01-09"});
 await add("Certified copy",{date:"2026-12-27",application:"123"});
 await add("Title search",{gat:"1",chain:"Deed"});
 await add("Evidence Register");assert(!txt().includes('Other File'));
 for(const kind of ["Vakalatnama","Affidavit","Legal notice"])await add("Drafting Studio",{kind});
 await click("Summary");assert(!txt().includes("Private question"));assert.equal(a.date_next_list,"2027-01-08");
 assert.equal(db.legalWorkspaceV1.p3Changes.length,5);
 await click("Profit & loss");for(const x of h.all().filter(x=>x.type==='checkbox')){x.checked=true;x.onchange()}assert(txt().includes("27,500.00"));
 const boxes=()=>h.all().filter(x=>x.type==="checkbox");
 await click("Save case links");assert.equal(saves,10);
 assert.equal(db.invoices[0].received,35000);assert.equal(db.officeExpenses[0].amount,7500);
 db.officeExpenses.unshift({amount:1});db.invoices[0].received=36000;
 api.openFile(a);await click("Profit & loss");assert(txt().includes("28,500.00"));assert.deepEqual(boxes().map(x=>x.checked),[true,true,false]);
 const input=n=>h.all().find(x=>x.name===n);
 const submit=()=>h.all().find(x=>x.tag==="form").onsubmit({preventDefault(){}});
 await click("Edit fee");input("figure").value="50001";await submit();assert.equal(writes,0);
 input("figure").value="40000.25";AOPDialog.confirm=async()=>false;await submit();assert.equal(writes,0);
 AOPDialog.confirm=async()=>true;await submit();const inv=db.invoices[0];
 assert.equal(writes,1);assert.equal(inv.due,9999.75);assert.equal(inv.lastPaymentReceipt.amount,4000.25);
 assert(txt().includes("32,500.25"));await click("Edit fee");input("figure").value="0";await submit();
 assert.equal(inv.status,"Unpaid");assert.equal(inv.due,50000);assert(!inv.lastPaymentReceipt);
 await click("Edit expense");input("figure").value="200.50";input("day").value="2026-02-30";
 await submit();assert.equal(writes,2);input("day").value="2026-12-26";input("detail").value="प्रवास";
 await submit();assert.equal(writes,3);const exp=db.officeExpenses[1];
 assert.equal(exp.amount,200.5);assert.equal(exp.description,"प्रवास");assert.equal(exp.account,"Cash");
 assert(txt().includes("200.50"));assert.equal(db.officeExpenses[0].amount,1);
 const patch={amount:10,description:"Test",date:exp.date};
 await assert.rejects(saveCaseFinance(b.cino,"expense",exp,JSON.stringify(exp),patch));
 await assert.rejects(saveCaseFinance(a.cino,"expense",exp,"stale",patch));
 cloud.permission="reader";await assert.rejects(saveCaseFinance(a.cino,"expense",exp,JSON.stringify(exp),patch));
 cloud.permission="owner";assert.equal(writes,3);
 api.openFile(b);await click("Profit & loss");assert.deepEqual(boxes().map(x=>x.disabled),[true,false,true]);assert(!txt().includes("Edit fee"));
 api.openFile(a);await click("Profit & loss");boxes().forEach(x=>x.checked=false);
 cloud.permission="reader";await click("Save case links");assert.equal(saves,10);
 cloud.permission="owner";await click("Save case links");assert.equal(db.legalWorkspaceV1.financeLinks.length,0);
 // Direct case-only totals, including cases with no linked invoices or expenses.
 api.openFile(a);await click("Profit & loss");
 const direct=async(k,v)=>{const edit=h.all().find(x=>x.dataset.figure===k);assert(edit&&!edit.disabled,k);edit.onclick();input("caseAmount").value=v;await submit()};
 const amounts=()=>db.legalWorkspaceV1.caseFiguresV1;
 const originalLedger=JSON.stringify([db.invoices,db.officeExpenses]);
 assert(!txt().includes("Other entries"));assert.equal(h.all().filter(x=>x.dataset.figure).length,4);
 await direct("received","1234.56");assert.equal(amounts()[0].received,123456);
 await direct("due","600");await direct("cost","250.10");assert(txt().includes("984.46"));
 await direct("net","-15.54");assert.equal(amounts()[0].net,-100000);
 assert(txt().includes("Adjustment"));assert(txt().includes("-₹15.54"));
 api.openFile(b);await click("Profit & loss");assert(!txt().includes("1,234.56"));
 await direct("due","-1");assert.equal(amounts().length,1);await click("Cancel");
 api.openFile(a);await click("Profit & loss");assert(txt().includes("-₹15.54"));
 h.all().find(x=>x.dataset.figure==="net").onclick();await click("Use automatic");assert.equal(amounts()[0].net,undefined);assert(txt().includes("984.46"));
 await direct("received","1.005");assert.equal(amounts()[0].received,123456);await click("Cancel");
 api.openFile(a);await click("Profit & loss");AOPDialog.confirm=async()=>false;
 await direct("due","125");assert.equal(amounts()[0].due,60000);
 AOPDialog.confirm=async()=>{cloud.permission="reader";return true};await submit();assert.equal(amounts()[0].due,60000);
 cloud.permission="owner";AOPDialog.confirm=async()=>true;failSave=true;await submit();assert.equal(amounts()[0].due,60000);
 failSave=false;await submit();assert.equal(amounts()[0].due,12500);
 assert.equal(JSON.stringify([db.invoices,db.officeExpenses]),originalLedger);assert.equal(writes,3);
 api.openFile(b);assert(!txt().includes("sample"));await click("Evidence Register");assert(txt().includes("Other File"));
 api.setTool("conflicts");const q=h.all().find(x=>x.type==='search');q.value='अजय';q.oninput();assert(txt().includes("Petitioner"));
 assert.equal(api.hasTool("portal"),false);
 assert(!txt().includes("Client portal"));
 api.setTool("portal");assert(!txt().includes("Review and share"));
 cloud.permission='reader';api.openFile(a);assert(txt().includes("owner access required"));
 console.log("PASS: linked records, drafts, privacy, timeline, date guards, conflict search, finance and owner guard",saves,"fixture saves",writes,"financial updates")
})().catch(e=>{console.error(e);process.exitCode=1});
