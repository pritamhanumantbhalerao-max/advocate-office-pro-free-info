"use strict";
(()=>{
 const str=value=>String(value??"").trim();
 const normalize=value=>str(value).normalize("NFC").toLocaleLowerCase("en-IN").replace(/[\u200c\u200d]/g,"").replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
 // Legacy imports may supply arrays, numbered text or delimited names. Keep
 // explicitly edited arrays authoritative (including an empty array).
 const splitPartyNames=value=>{
  if(Array.isArray(value))return value.flatMap(v=>typeof v==='string'?[v.trim()].filter(Boolean):[]);
  if(typeof value!=='string')return [];
  return value.replace(/\s+(?=\d{1,3}[.)]\s+)/g,'\n').split(/[\n\r;,|~]+/).map(v=>v.replace(/^\s*\d{1,3}[.)]\s*/, '').trim()).filter(Boolean);
 };
 const partyNames=(c,side)=>{
  const key=side==='p'?'petitionerNames':'respondentNames',raw=side==='p'?'petparty_name':'resparty_name',local=side==='p'?'lpetparty_name':'lresparty_name';
  return Array.isArray(c?.[key])?splitPartyNames(c[key]):(splitPartyNames(c?.[raw]).length?splitPartyNames(c[raw]):splitPartyNames(c?.[local]));
 };
 const party=(c,side)=>partyNames(c,side).join('; ');
 const names=c=>[...partyNames(c,'p'),...partyNames(c,'r'),...splitPartyNames(c?.lpetparty_name),...splitPartyNames(c?.lresparty_name)].map(normalize).filter(Boolean);
 const parties=c=>{const p=party(c,"p"),r=party(c,"r");return p&&r?p+" vs "+r:p||r||"Parties not recorded"};
 const number=c=>[str(c?.type_name),[str(c?.reg_no),str(c?.reg_year)].filter(Boolean).join("/")].filter(Boolean).join(" ");
 const label=c=>[parties(c),number(c),str(c?.cino)].filter(Boolean).join(" · ");
 const distinct=c=>[number(c),str(c?.cino)].filter(Boolean).join(" · ");
 function wordMatch(hay,terms){return terms.every(w=>/^\d+$/.test(w)?hay.split(" ").includes(w):hay.includes(w))}
 function score(c,query,mode="party"){
  const q=normalize(query);if(!q)return 1;const terms=q.split(" "),ns=names(c),all=ns.join(" vs ");
  let partyScore=0;
  if(ns.some(n=>n===q))partyScore=500;
  else if(ns.some(n=>n.startsWith(q)))partyScore=420;
  else if(ns.some(n=>n.includes(q)))partyScore=340;
  else if(wordMatch(all,terms))partyScore=260;
  if(mode==="party")return partyScore;
  const cnr=str(c?.cino).toUpperCase(),compact=str(query).replace(/[^a-z0-9]/gi,"").toUpperCase();
  const caseHay=normalize([number(c),c?.type_name,c?.reg_no,c?.reg_year,c?.cino].filter(Boolean).join(" "));
  let refScore=compact&&cnr===compact?240:compact.length>=4&&cnr.includes(compact)?180:wordMatch(caseHay,terms)?140:0;
  if(mode==="reference")return refScore;
  if(partyScore||refScore)return Math.max(partyScore,refScore);
  const other=normalize([c?.establishment_name,c?.court_no_desg_name,c?.purpose_name,c?.disp_name].filter(Boolean).join(" "));
  return wordMatch(other,terms)?80:0;
 }
 const collator=new Intl.Collator("en-IN",{numeric:true,sensitivity:"base"});
 const compare=(a,b)=>{const ap=party(a,"p")||party(a,"r"),bp=party(b,"p")||party(b,"r");return Number(!ap)-Number(!bp)||collator.compare(ap,bp)||collator.compare(party(a,"r"),party(b,"r"))||collator.compare(number(a),number(b))};
 function find(list,query,mode="all",limit=12){return list.filter(c=>c&&str(c.cino)).map(c=>({c,s:score(c,query,mode)})).filter(v=>v.s>0).sort((a,b)=>b.s-a.s||compare(a.c,b.c)).slice(0,limit).map(v=>v.c)}
 window.AOPCaseSearch={normalize,splitPartyNames,partyNames,party,parties,number,label,distinct,score,compare,find};
})();
