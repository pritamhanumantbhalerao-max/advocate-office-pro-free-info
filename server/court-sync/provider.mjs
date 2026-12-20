// Server-only connector for the documented eCourtsIndia Partner API.
// Inactive until an approved owner, server secret, and durable credit reservation
// mechanism are configured. Never import this module from a browser bundle.
const ROOT="https://webapi.ecourtsindia.com/api/partner";
export const SOURCE="eCourtsIndia Partner API (independent data provider)";
export const TRIAL_LIMIT_PAISE=20000;
export const REFRESH_COST=15,DETAIL_COST=150;
const clean=v=>typeof v==="string"?v.trim():"";
export function cnrId(v){const c=clean(v).toUpperCase();if(!/^[A-Z]{4}[0-9]{12}$/.test(c)&&! /^[A-Z0-9]{16}$/.test(c))throw Error("Invalid CNR");return c}
const day=v=>{const s=clean(v).slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&s.slice(0,4)>="1900"&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s?s:""};
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():"";
const limited=(v,n=500)=>clean(v).slice(0,n);
const people=v=>Array.isArray(v)?v.filter(x=>typeof x==="string"&&x.trim()).map(x=>limited(x,200)).slice(0,20).join("; ").slice(0,1200):"";
export function mapCaseDetails(expected,response,completedAt){
 const cnr=cnrId(expected),data=response?.data,c=data?.courtCaseData,entity=data?.entityInfo;
 if(!c||cnrId(c.cnr)!==cnr||(entity?.cnr&&cnrId(entity.cnr)!==cnr))throw Error("Case identity mismatch");
 const checkedAt=iso(completedAt);if(!checkedAt)throw Error("Missing confirmed refresh completion");
 const status=clean(c.caseStatus).toUpperCase();if(!["PENDING","DISPOSED"].includes(status))throw Error("Unrecognized court case status");
 const next=day(c.nextHearingDate),other=day(entity?.nextDateOfHearing),decision=day(c.decisionDate);
 if(next&&other&&other!==next)throw Error("Conflicting hearing dates; manual review needed");
 if(status==="DISPOSED"&&!decision)throw Error("Disposal date missing; manual review needed");
 if(status==="PENDING"&&decision)throw Error("Pending status conflicts with decision date");
 if(status==="PENDING"&&!next&&!other)throw Error("No verified next hearing date returned");
 const fields={};
 function put(k,v){if(v)fields[k]=v}
 put("date_next_list",next||other);if(status==="DISPOSED")put("date_of_decision",decision);
 put("petparty_name",people(c.petitioners));put("resparty_name",people(c.respondents));
 put("type_name",limited(c.caseTypeRaw||c.caseType,100));put("establishment_name",limited(c.courtName,300));
 const reg=clean(c.registrationNumber).match(/^(\d{1,12})\s*\/\s*(\d{4})$/);if(reg){fields.reg_no=reg[1];fields.reg_year=reg[2]}
 const histories=Array.isArray(c.historyOfCaseHearings)?c.historyOfCaseHearings:[];
 // Only use a stage explicitly attached to the same reported next date.
 const stages=histories.filter(h=>h&&day(h.hearingDate)===(next||other)&&day(h.businessOnDate)).sort((a,b)=>day(b.businessOnDate).localeCompare(day(a.businessOnDate)));
 if(stages.length){put("purpose_name",limited(stages[0].purposeOfListing,200));put("court_no_desg_name",limited(stages[0].judge,200))}
 return {cnr,status,source:SOURCE,checkedAt,sourceModifiedAt:iso(entity?.dateModified)||null,fields};
}
export function mergeCourtSnapshot(old,snapshot){
 if(cnrId(old?.cino)!==snapshot.cnr)throw Error("Refusing cross-case merge");
 if(!iso(snapshot.checkedAt)||snapshot.source!==SOURCE)throw Error("Invalid source metadata");
 const manual=iso(old.caseEditedAt||old.verifiedAt);if(manual&&manual>snapshot.checkedAt)return {record:old,applied:false,reason:"Newer manual edit"};
 const previous=iso(old.courtSyncAt);if(previous&&previous>=snapshot.checkedAt)return {record:old,applied:false,reason:"Already applied"};
 // Never silently reopen a disposed case. This needs a human review.
 if(day(old.date_of_decision)&&snapshot.status==="PENDING")return {record:old,applied:false,reason:"Potential reopened case; review"};
 const record={...old};
 for(const [k,v] of Object.entries(snapshot.fields??{})){
   if(["date_next_list","date_of_decision"].includes(k)){const d=day(v);if(d)record[k]=d}
   else if(["petparty_name","resparty_name","type_name","establishment_name","reg_no","reg_year","purpose_name","court_no_desg_name"].includes(k)&&limited(v,1200))record[k]=limited(v,1200);
 }
 // Notes, custom fields, IDs and manual verifiedAt are untouched.
 record.courtSyncAt=snapshot.checkedAt;record.courtSyncSource=snapshot.source;record.courtSyncModifiedAt=snapshot.sourceModifiedAt;
 return {record,applied:true};
}
export function makeProvider({enabled=false,token="",reserve,fetchImpl=globalThis.fetch}={}){
 if(typeof window!=="undefined")throw Error("Server-only provider connector");
 async function request(path,{method="GET",body,cost=0,operation,cnr}={}){
  if(!enabled||!token||typeof reserve!=="function")throw Error("Trial not configured or enabled");
  // The caller must atomically reserve each paid operation from a durable
  // lifetime ledger BEFORE making the call, not a browser counter.
  if(cost&&!await reserve({cost,operation,cnr}))throw Error("Trial spending cap reached");
  const response=await fetchImpl(ROOT+path,{method,headers:{Authorization:"Bearer "+token,Accept:"application/json",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000),redirect:"error"});
  if(!response.ok)throw Error("Court provider HTTP "+response.status);
  return await response.json();
 }
 return {
   async status(c){const cnr=cnrId(c),res=await request("/case/bulk-refresh-status",{method:"POST",body:{cnrs:[cnr]}});const row=res?.data?.results?.find(x=>x.cnr===cnr);if(!row)throw Error("Unknown refresh status");return row},
   async enqueue(c){const cnr=cnrId(c);const prior=await this.status(cnr);if(prior.status==="PENDING")return {cnr,status:"ALREADY_PENDING",requestedAt:prior.requestedAt};return request("/case/"+cnr+"/refresh",{method:"POST",cost:REFRESH_COST,operation:"refresh",cnr})},
   async detail(c,expectedSince){const cnr=cnrId(c),status=await this.status(cnr),requested=iso(status.requestedAt),done=iso(status.completedAt),since=iso(expectedSince);
     if(status.status!=="COMPLETED"||!requested||!done||!since||requested<since||done<requested)throw Error("Fresh refresh not confirmed");
     const result=await request("/case/"+cnr,{cost:DETAIL_COST,operation:"detail",cnr});return mapCaseDetails(cnr,result,done)}
 };
}
