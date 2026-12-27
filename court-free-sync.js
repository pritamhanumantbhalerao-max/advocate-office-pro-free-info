/* Free hearing-date merge from a user-selected, refreshed official eCourts export.
   No network calls; existing office data is never replaced by an imported case. */
(function (root) {
 "use strict";
 const cnr=v=>typeof v==="string"&&/^[A-Z]{4}[0-9]{12}$/.test(v)?v:null;
 function validDay(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v.slice(0,4)<"1900")return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v}
 const disposed=x=>!!(x?.date_of_decision&&x.date_of_decision!=="0000-00-00")||/^(disposed|decided|closed|d)$/i.test(String(x?.case_status||"").trim());
 function merge(saved,exported,day,at=new Date().toISOString()){
  if(!Array.isArray(saved)||!Array.isArray(exported)||!validDay(day))throw Error("Invalid court export or date");
  const rows=new Map(),ambiguous=new Set(),seen=new Set(),localDuplicates=new Set();
  for(const r of exported){const id=cnr(r?.cino);if(!id)continue;const prior=rows.get(id);if(prior&&(prior.date_next_list!==r.date_next_list||disposed(prior)!==disposed(r)))ambiguous.add(id);else if(!prior)rows.set(id,r);}
  for(const row of saved){const id=cnr(row?.cino);if(!id)continue;if(seen.has(id))localDuplicates.add(id);seen.add(id)}
  let updated=0,skipped=0;
  const cases=saved.map(old=>{
   const id=cnr(old?.cino),incoming=rows.get(id);if(!incoming)return old;
   const date=incoming.date_next_list;
   if(ambiguous.has(id)||localDuplicates.has(id)||disposed(old)||disposed(incoming)||!validDay(old.date_next_list)||old.date_next_list>day||!validDay(date)||date<=day||date===old.date_next_list){skipped++;return old}
   // Keep all user-owned attributes, notes, representation, files and prior audits intact.
   const history=Array.isArray(old.officeTimelineV1)?old.officeTimelineV1.filter(x=>x&&typeof x==="object").slice(-29):[];
   history.push({at,kind:"Court export sync",changes:[{label:"Hearing date (eCourts export)",before:old.date_next_list,after:date}]});
   updated++;
   return {...old,date_next_list:date,officeTimelineV1:history};
  });
  return {cases,updated,skipped,ambiguous:[...ambiguous]};
 }
 root.AOPFreeCourtSync={merge,validDay};
})(typeof globalThis!=="undefined"?globalThis:window);
