// Synthetic records only. Run with node tests/wallet-category-links.cjs.
const assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(__dirname+'/../office-core.js','utf8');
const a='MHTE000000000001',b='MHTE000000000002';
const db={ecourtCases:[{cino:a},{cino:b}],officeExpenses:[],walletCategoriesV1:[],legalWorkspaceV1:{financeLinks:[{id:a,items:['invoice:one']}],caseFiguresV1:[{id:b,due:50}]}};
const api=new Function('db','crypto','const cloud={permission:"owner"},casePartyTitle=x=>x.cino;'+
 src.slice(src.indexOf('const walletDefaults='),src.indexOf('function walletPremium(day,a){'))+
 'return {categoryList,categoryFor,walletLinkPatch,walletMovementRows,walletBalance,walletSum,walletNewMovement};')(db,require('node:crypto'));
assert.equal(api.categoryList('income').length,10);
assert.equal(api.categoryList('expense').length,17);
assert.equal(api.categoryFor({category:'Salary'},'expense').name,'Staff salary');
db.walletCategoriesV1.push({id:'one',kind:'income',name:'Custom',archived:false});
const entry={category:'Custom',walletCategoryId:'one'};
db.walletCategoriesV1[0].name='Revised';
assert.equal(api.categoryFor(entry,'income').name,'Revised');
assert.equal(entry.category,'Custom');
assert.equal(api.categoryFor(entry,'expense'),undefined);
const x={amount:40};
db.legalWorkspaceV1=api.walletLinkPatch(null,null,x,'expense',a);
db.officeExpenses.push(x);
assert.deepEqual(db.legalWorkspaceV1.financeLinks[0].items,['invoice:one','expense:'+x.p3ExpenseId]);
const y={...x};
db.legalWorkspaceV1=api.walletLinkPatch(x,'expense',y,'expense',b);
db.officeExpenses[0]=y;
assert.deepEqual(db.legalWorkspaceV1.financeLinks.map(l=>l.items),[['invoice:one'],['expense:'+x.p3ExpenseId]]);
const z={...y};
db.legalWorkspaceV1=api.walletLinkPatch(y,'expense',z,'income',b);
assert.equal(z.courtBoardRef,b);assert.equal(z.p3ExpenseId,undefined);
assert.deepEqual(db.legalWorkspaceV1.financeLinks,[{id:a,items:['invoice:one']}]);
assert.equal(db.legalWorkspaceV1.caseFiguresV1[0].due,50);
assert.throws(()=>api.walletLinkPatch(null,null,{},'income','missing'));
const movement=(mode,n,balance)=>api.walletNewMovement(mode,n,'test',{cash:balance,bank:0},'2026-12-28','2026-12-28T00:00:00Z',require('node:crypto').randomUUID());
const rows=api.walletMovementRows([movement('addCash',500,0),movement('drawCash',200,500)]);
assert.equal(api.walletBalance(rows),300);
for(const kind of ['income','expense'])assert.equal(api.walletSum(rows,kind),0);
assert.throws(()=>movement('drawCash',301,300));
console.log('PASS: categories, linked case moves, owner movements and insufficient funds');
