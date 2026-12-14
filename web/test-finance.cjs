const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=['receipt','finance','app'].map(x=>fs.readFileSync('public/'+x+'.js','utf8')).join('\n')
const storage={getItem(k){return this[k]},setItem(k,v){this[k]=v}},el={}
const ctx={assert,noteWrite(){},syncNow(){},syncControls(){return ''},startSync(){},syncLabel(){},statusText:'',state(){},document:{querySelector:q=>el[q]??={showModal(){},close(){},querySelectorAll:()=>[]},querySelectorAll:()=>[0,1,2,3].map(value=>({value}))},localStorage:storage,lucide:{createIcons(){}},structuredClone,scrollTo(){},clearTimeout(){},setTimeout(){},alert(){},confirm:()=>true}
vm.runInNewContext(code+`
go(3)
let m=today().slice(0,7)
assert.equal(sum(balances()),18500000)
assert.equal(stats(m).spent,6500000)
db.logs=[]
editWallet();$('#walletTitle').value='Thẻ';$('#opening').value=1000000;$('#tone').value=2;keepWallet()
assert.equal(stats(m).income,0)
transfer();$('#originWallet').value=2;$('#destWallet').value=1;$('#moveAmount').value=500000;$('#moveDay').value=today();postTransfer()
assert.equal(sum(balances()),1000000);assert.equal(balances()[1],500000)
assert.equal(stats(m).spent,0);assert.equal(stats(m).income,0)
$('#destWallet').value=2;postTransfer();assert.equal(db.logs.length,1)
receipt();sample();$('#day').value=today();$('#shop').value='Siêu thị';$('#purchaseWallet').value=1;confirmBill()
assert.equal(balances()[1],110000);assert.equal(stats(m).spent,225000)
assert.equal(sum([...stats(m).cats.values()]),225000)
$('#repayWallet').value=2;receiveGroup(0,55000)
assert.equal(balances()[2],555000);assert.equal(stats(m).income,0);assert.equal(stats(m).spent,225000)
showBudget();$('#monthLimit').value=200000;storeBudget();load()
assert.equal(db.budgets[m].total,200000);assert.match(reportPanel(),/Vượt 25.000/)
assert.equal(shiftMonth('2026-01',-1),'2025-12')
assert.equal(stats(shiftMonth(m,-1)).spent,0)
$('#reassign').value=0;moveRecord(1);assert.equal(sum(balances()),665000);assert.equal(balances()[0],-390000)
for(let total=3;total<100;total++){
 const items=[{cost:total,cat:'A',share:true},{cost:total+2,cat:'B',share:true}]
 const l=calc(items,db.members)
 db.logs=[{...l,items,kind:'Chi',date:today()}]
 assert.equal(sum([...stats(m).cats.values()]),l.personal)
}
`,ctx)
console.log('PASS wallet balances, transfer, budget, family, rounding, history')
