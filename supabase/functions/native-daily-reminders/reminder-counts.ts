export function reminderCounts(data: any, now = Date.now()) {
  const day = new Date(now+19800000).toISOString().slice(0,10);
  const tomorrow = new Date(now+19800000+86400000).toISOString().slice(0,10);
  const arr=(v:any):any[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
  const valid=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  const active=arr(data?.ecourtCases).filter(x=>!x.date_of_decision||x.date_of_decision==='0000-00-00');
  const open=(x:any)=>!['completed','cancelled','canceled'].includes(String(x.status??'').trim().toLowerCase());
  const planner=arr(data?.legalWorkspaceV1?.planner).filter(open);
  const staff=arr(data?.staffManagement?.tasks).filter(open);
  const cap=(n:number)=>Math.min(n,100000);
  return {day,hearings:cap(active.filter(x=>x.date_next_list===day).length),tomorrow:cap(active.filter(x=>x.date_next_list===tomorrow).length),pending:cap(planner.length+staff.length),due:cap(planner.filter(x=>valid(x.date)&&x.date<=day).length+staff.filter(x=>valid(x.due)&&x.due<=day).length)};
}
