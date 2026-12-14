const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/finance.js','utf8')+'\n'+fs.readFileSync('public/receipt.js','utf8')+'\n'+fs.readFileSync('public/app.js','utf8')
const el={}, storage={getItem(k){return this[k]},setItem(k,v){this[k]=v}}
const ctx={noteWrite(){},syncNow(){},syncControls(){return ""},startSync(){},syncLabel(){},statusText:"",state(){},document:{querySelector:q=>el[q]??={showModal(){},close(){}},querySelectorAll:()=>[0,1,2,3].map(value=>({value}))},localStorage:storage,lucide:{createIcons(){}},structuredClone,scrollTo(){},clearTimeout(){},setTimeout(){},assert,confirm:()=>true}
vm.runInNewContext(code+`
for(let i=0;i<5;i++)go(i)
receipt();sample();assert.equal(totals().due,165000);assert.equal(totals().personal,225000)
$('#day').value=today();$('#shop').value='Siêu thị';confirmBill();assert.equal(db.stock[1].q,2);assert.equal(db.stock.length,6)
assert.equal(groups().length,3)
personDetail(0);assert.match(dlg.innerHTML,/Nước giặt/);assert.doesNotMatch(dlg.innerHTML,/Dầu gội/)
assert.equal(groups()[0].bills[0].items[0].portion,46250)
assert.equal(groups()[0].bills[0].items[1].portion,8750)
receiveGroup(0,30000);assert.equal(db.logs[1].debts[0].left,25000)
let older=structuredClone(db.logs[1]);older.date='2024-01-15';older.name='Chợ';older.debts[0].left=55000
db.logs.unshift(older)
assert.equal(groups()[0].left,25000)
period='range';fromDate='2024-01-01';toDate=today()
assert.equal(groups().length,3);assert.equal(groups()[0].left,80000);assert.equal(groups()[0].bills.length,2)
receiveGroup(0,80001);assert.equal(groups()[0].left,80000)
receiveGroup(0,61000);assert.equal(groups()[0].left,19000)
assert.equal(db.logs[0].allocations[0].value,55000);assert.equal(db.logs[0].allocations[1].value,6000)
assert.equal(groups()[1].left,110000)
load();assert.equal(groups()[0].left,19000)
receiveGroup(0,19000);assert.equal(groups().find(g=>g.name==='An').left,0)
period='2024-01';assert.equal(groups().find(g=>g.name==='An').amount,55000)
for(let count=2;count<=9;count++){
 let items=[1,17,25,40001].map(cost=>({cost,share:true})),l={items,...calc(items,Array(count).fill('x'))}
 l.debts.forEach((d,j)=>assert.equal(sum(itemShares(l,j).map(p=>p.portion)),d.amount))
}
switchMode();assert.equal(db.stock.length,0);receipt();$('#raw').value='Dầu ăn 2 x 32.000 64.000\\nTổng 64.000';parseText();assert.equal(draft.length,1);assert.equal(draft[0].q,2);assert.equal(draft[0].cost,64000)
$('#expected').value=100;totals();assert.ok($('#submitBill').disabled)
for(let i=1;i<8;i++){let r=calc([{cost:100003,share:true}],Array(i).fill('x'));assert.equal(r.personal+r.due,100003)}
// Stock history preserves the original product, barcode and photo.
db.stock=[{name:'Dầu ăn',q:1,unit:'chai',cat:'Nhà bếp',min:1,barcode:'4006381333931',photo:'https://example.test/oil.jpg'}]
go(1);assert.match(products(),/Dầu ăn/)
adjust(0,-1);assert.equal(db.stock.length,1);assert.doesNotMatch(products(),/Dầu ăn/)
setStockHistory(true);assert.match(products(),/Dầu ăn/);assert.match(products(),/Dùng lại/)
assert.equal(db.stock[0].barcode,'4006381333931')
load();assert.equal(db.stock[0].q,0);assert.equal(db.stock[0].photo,'https://example.test/oil.jpg')
adjust(0,1);assert.doesNotMatch(products(),/Dầu ăn/)
setStockHistory(false);assert.match(products(),/Dầu ăn/);assert.equal(db.stock.length,1)
adjust(0,-1)
receipt(0);$('#expected').value=0;$('#discount').value=0;draft[0].cost=50000;$('#day').value=today();$('#shop').value='Mua lại';confirmBill()
assert.equal(db.stock.length,1);assert.equal(db.stock[0].q,1);assert.equal(db.stock[0].barcode,'4006381333931');assert.equal(db.stock[0].photo,'https://example.test/oil.jpg')
`,ctx)
console.log("PASS")
