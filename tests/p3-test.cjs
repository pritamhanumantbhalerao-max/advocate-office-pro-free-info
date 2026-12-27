const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;
class El {
 constructor(tag){Object.assign(this,{tag,children:[],value:"",textContent:"",dataset:{},classList:{add(){},toggle(){}}})}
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
const root=fs.existsSync('legal-tools.js')?'':'../';
for(const name of ['case-search','legal-tools'])require('./'+root+name+'.js');
const a={cino:"MHTE000000000001",petparty_name:"अजय",resparty_name:"John",date_next_list:"2027-01-08",establishment_name:"Test Court"},b={cino:"MHTE000000000002"};
const db={ecourtCases:[a,b],settings:{name:"Test"},clients:[],invoices:[{received:35000,due:15000}],officeExpenses:[{amount:7500}],legalWorkspaceV1:{evidence:[{id:"other",title:"Other File",caseRef:b.cino}]}};
const api=AOPLegalTools;
let saves=0;
api.start({getData:()=>db,canWrite:true,canSave:()=>true,today:()=>"2026-12-27",persist:async()=>!!++saves,navigateTool:api.setTool});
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
 api.openFile(b);assert(!txt().includes("sample"));await click("Evidence Register");assert(txt().includes("Other File"));
 api.setTool("conflicts");const q=h.all().find(x=>x.type==='search');q.value='अजय';q.oninput();assert(txt().includes("Petitioner"));
 cloud.permission='reader';api.openFile(a);assert(txt().includes("owner access required"));
 console.log("PASS: linked records, drafts, privacy, timeline, date guards, conflict search, finance and owner guard",saves,"fixture saves")
})().catch(e=>{console.error(e);process.exitCode=1});
