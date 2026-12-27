const assert=require('node:assert/strict');
const handlers={},fields={},hits=[];
const listen=(name,fn)=>handlers[name]=fn;
global.self=global.window={location:{origin:"https://example.test"},addEventListener:listen};
global.document={getElementById:id=>fields[id]??={},addEventListener:listen};
global.caches={open:async name=>{assert.equal(name,'aop-brief-shell-v1');return {match:req=>{hits.push(req.url);return 'shell'}}}};
global.fetch=async()=>{throw Error('network disabled')};
require('../sw.js');
require('../brief-vault.js');
(async()=>{
 function get(path){
  let answer;
  handlers.fetch({request:new Request(self.location.origin+path),respondWith:p=>answer=p});
  return answer
 }
 for(const path of ['/case-offline.html','/brief-vault.js'])assert.equal(await get(path),'shell');
 for(const path of ['/office.html','/case-offline.html?x=1','/api/data'])await assert.rejects(get(path),/network disabled/);
 assert.equal(hits.length,2);
 const {seal,storageKey}=window.AOPBriefVault;
 const phrase='sample-only-123456',body='केस नमुना 2027';
 let saved=await seal(body,phrase);
 global.localStorage={getItem:k=>{assert.equal(k,storageKey);return saved},removeItem:k=>{assert.equal(k,storageKey);saved=null}};
 async function unlock(p){fields.briefPass.value=p;await fields.openBrief.onclick();assert.equal(fields.briefPass.value,'');return fields.briefContent.textContent}
 assert.equal(await unlock(phrase),body);
 document.hidden=true;handlers.visibilitychange();assert.equal(fields.briefContent.textContent,'');
 assert.match(await unlock('wrong'),/incorrect/);
 const pending=unlock(phrase);handlers.pagehide();assert.equal(await pending,'');
 fields.eraseBrief.onclick();assert.equal(saved,null);
 assert.match(await unlock(phrase),/No saved copy/);
 console.log('PASS: simulated network loss, shell allowlist, Marathi unlock, lock on hide/navigation, erase');
})().catch(e=>{console.error(e);process.exitCode=1});
