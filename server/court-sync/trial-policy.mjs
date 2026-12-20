import {cnrId} from "./provider.mjs";
export const TRIAL_POLICY=Object.freeze({maxLifetimePaise:20000,maxRefreshesPerDay:5,maxTrialCases:20,mode:"hearing-window"});
export function chooseDueCases(list,today,lastSyncByCnr={},policy=TRIAL_POLICY){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today))throw Error("Invalid local date");
 const plusDays=n=>new Date(Date.parse(today+"T00:00:00Z")+86400000*n).toISOString().slice(0,10);
 const candidates=[],seen=new Set();
 for(const c of list){
   let cnr;try{cnr=cnrId(c?.cino)}catch{continue}if(seen.has(cnr))continue;seen.add(cnr);
   if(c.date_of_decision&&c.date_of_decision!=="0000-00-00")continue;
   const next=typeof c.date_next_list==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(c.date_next_list)&&c.date_next_list>="1900"?c.date_next_list:"";
   const checked=lastSyncByCnr[cnr];if(checked?.pending||checked?.lastAttemptDay===today)continue;
   // Check unknown or past dates first; then tomorrow/today; then weekly
   // review of other cases. No billable polling while a refresh is queued.
   const old=!checked?.lastSuccessDay||checked.lastSuccessDay<=plusDays(-7);
   if(!next||next<=plusDays(1)||old)candidates.push({cnr,rank:!next||next<today?0:next===today?1:next===plusDays(1)?2:3,next});
 }
 return candidates.sort((a,b)=>a.rank-b.rank||a.next.localeCompare(b.next)||a.cnr.localeCompare(b.cnr)).slice(0,Math.min(policy.maxRefreshesPerDay,policy.maxTrialCases)).map(x=>x.cnr)
}
