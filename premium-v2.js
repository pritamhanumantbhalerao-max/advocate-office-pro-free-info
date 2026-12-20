"use strict";
(()=>{
  const $=id=>document.getElementById(id);
  const key="aop-free-premium-theme";
  let context=null, viewYear=0,viewMonth=0,selected="",indexed=new Map(),dayButtons=[];
  const dayFmt=new Intl.DateTimeFormat("en-IN",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const monthFmt=new Intl.DateTimeFormat("en-IN",{timeZone:"UTC",month:"long",year:"numeric"});
  const iso=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
  function validDate(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)<"1900")return false;const [y,m,d]=s.split("-").map(Number);return iso(y,m-1,d)===s;}
  function current(){const t=context.today();return validDate(t)?t:new Date().toISOString().slice(0,10)}
  function format(s){return dayFmt.format(new Date(s+"T00:00:00Z"))}
  function setTheme(v,remember){
    const dark=v==="dark";
    document.body.setAttribute("data-theme",dark?"dark":"light");
    const b=$("themeToggle");if(b){b.textContent=dark?"Light mode":"Dark mode";b.setAttribute("aria-pressed",String(dark))}
    if(remember)try{localStorage.setItem(key,dark?"dark":"light")}catch{}
  }
  function setMonth(date){const [y,m]=date.split("-").map(Number);viewYear=y;viewMonth=m-1;selected=date;}
  function moveMonth(delta){
    const n=new Date(Date.UTC(viewYear,viewMonth+delta,1));
    if(n.getUTCFullYear()<1900||n.getUTCFullYear()>9999)return;
    setMonth(n.toISOString().slice(0,10));renderCalendar();
  }
  function refreshData(){
    const db=context.getData(),cases=Array.isArray(db?.ecourtCases)?db.ecourtCases:[], now=current(), [y,m,d]=now.split("-").map(Number),end=iso(y,m-1,d+7);
    indexed=new Map();
    let active=0, upcoming=0;
    for(const item of cases){
      if(!item||context.isDisposed(item))continue;
      active++;
      const date=item.date_next_list;if(!validDate(date))continue;
      if(!indexed.has(date))indexed.set(date,[]);
      indexed.get(date).push(item);
      if(date>now&&date<=end)upcoming++;
    }
    $("premiumPending").textContent=String(active);
    $("premiumToday").textContent=String(indexed.get(now)?.length||0);
    $("premiumUpcoming").textContent=String(upcoming);
    $("premiumDate").textContent=format(now);
    const next=[...indexed.keys()].filter(d=>d>=now).sort()[0];
    $("premiumNextHearing").textContent=next?"Next saved hearing: "+format(next)+" · "+indexed.get(next).length+" case(s).":"No upcoming hearing dates saved.";
  }
  function agenda(){
    $("diarySelected").textContent=format(selected);
    const target=$("diaryAgenda");target.replaceChildren();
    const cases=indexed.get(selected)||[];
    if(!cases.length){const p=document.createElement("p");p.textContent="No saved hearings for this date.";target.append(p);return}
    for(const x of cases){
      const row=document.createElement("article");row.className="agenda-case";
      const caseTitle=document.createElement("strong");
      caseTitle.textContent=window.AOPCaseSearch?.parties(x)||[x.petparty_name,x.resparty_name].filter(Boolean).join(" vs ")||"Parties not recorded";
      const parties=document.createElement("span");parties.textContent=window.AOPCaseSearch?.distinct(x)||[x.type_name,x.reg_no,x.reg_year,x.cino].filter(Boolean).join(" · ");
      const court=document.createElement("span");court.textContent=[x.establishment_name,x.purpose_name].filter(Boolean).join(" · ")||"Court / stage not recorded";
      row.append(caseTitle,parties,court);if(context.openCase){const open=document.createElement("button");open.type="button";open.className="btn light";open.textContent="Case details";open.onclick=()=>context.openCase(x);row.append(open)}target.append(row);
    }
  }
  function selectDate(date){
    selected=date;
    for(const {button,date:cellDate} of dayButtons)button.setAttribute("aria-pressed",String(cellDate===selected));
    agenda();
  }
  function renderCalendar(){
    const grid=$("diaryGrid"),now=current();grid.replaceChildren();dayButtons=[];
    $("diaryMonth").textContent=monthFmt.format(new Date(Date.UTC(viewYear,viewMonth,1)));
    const offset=(new Date(Date.UTC(viewYear,viewMonth,1)).getUTCDay()+6)%7, count=new Date(Date.UTC(viewYear,viewMonth+1,0)).getUTCDate();
    for(let i=0;i<offset;i++){const blank=document.createElement("span");blank.setAttribute("aria-hidden","true");grid.append(blank)}
    for(let day=1;day<=count;day++){
      const date=iso(viewYear,viewMonth,day),num=indexed.get(date)?.length||0;
      const button=document.createElement("button");button.type="button";button.className="diary-day"+(num?" has-hearing":"")+(date===now?" is-today":"");
      button.setAttribute("aria-label",format(date)+(num?", "+num+" saved hearings":", no saved hearings"));button.setAttribute("aria-pressed",String(date===selected));
      if(date===now)button.setAttribute("aria-current","date");
      const label=document.createElement("span");label.textContent=String(day);button.append(label);
      if(num){const badge=document.createElement("small");badge.textContent=String(num);button.append(badge)}
      button.onclick=()=>selectDate(date);dayButtons.push({button,date});grid.append(button);
    }
    agenda();
  }
  function refresh(){if(!context)return;refreshData();renderCalendar()}
  function start(options){
    if(context||!$("premiumDiary")||!$("premiumInsights")||!$("themeToggle"))return;
    context=options;
    let theme="light";try{if(localStorage.getItem(key)==="dark")theme="dark"}catch{}
    setTheme(theme,false);
    $("themeToggle").onclick=()=>setTheme(document.body.getAttribute("data-theme")==="dark"?"light":"dark",true);
    const navigate=tab=>{context.showTab(tab);window.scrollTo(0,0)};
    $("premiumNewBill").onclick=()=>navigate("newInvoice");
    $("premiumOpenCases").onclick=()=>navigate("caseList");
    $("premiumOpenDiary").onclick=()=>{navigate("caseList");const details=$("caseDiaryDetails");if(details){details.open=true;details.scrollIntoView({block:"start",behavior:"smooth"})}};
    $("diaryPrev").onclick=()=>moveMonth(-1);
    $("diaryNext").onclick=()=>moveMonth(1);
    $("diaryToday").onclick=()=>{setMonth(current());refresh()};
    setMonth(current());refresh();
    for(const id of ["themeToggle","premiumQuick","premiumInsights","premiumDiary"])$(id).hidden=false;
  }
  window.AOPPremium={start,refresh};
})();


