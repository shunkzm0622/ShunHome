const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const ctx={sum:a=>a.reduce((s,n)=>s+n,0),norm:s=>s.toLowerCase().trim()}
vm.runInNewContext(fs.readFileSync('public/receipt.js','utf8'),ctx)
const {parseBill,discounted,classifier}=ctx
const b=parseBill(`WinMart
Ngày 14/12/2026
Nước giặt OMO
2 x 92.500 185.000
8931234567890 Dầu gội 1 125,000 125,000
Khăn giấy 35 000
Giảm giá -20.000
Tổng thanh toán 325.000
Tiền khách đưa 400.000
Tiền thừa 75.000`)
console.log(b)
assert.equal(b.items.length,3)
assert.equal(b.discount,20000);assert.equal(b.expected,325000)
assert.equal(b.date,'2026-12-14');assert.equal(b.shop,'WinMart')
assert.equal(ctx.sum(discounted(b.items,b.discount).map(x=>x.cost)),325000)
assert.equal(parseBill('Mì gói 3 x 5.000').items[0].cost,15000)
assert.equal(parseBill('Sữa tắm 125.000 đ').items[0].cost,125000)
let f=classifier({stock:[],logs:[]})
assert.equal(f('OMO MATIC 3.7KG',true).cat,'Gia dụng')
assert.equal(f('Dầu gội',true).cat,'Cá nhân')
assert.equal(f('Dầu gội',false).cat,undefined)
assert.equal(f('Sản phẩm XYZ',true).cat,undefined)
f=classifier({stock:[],logs:[{items:[{name:'Nước giặt OMO',sourceName:'OMO MT',share:true,unit:'túi',cat:'Giặt giũ'}]}]})
assert.equal(f('OMO MT',true).cat,'Giặt giũ');assert.equal(f('OMO MT',true).share,true)
for(let d=0;d<=30;d++)assert.equal(ctx.sum(discounted([{cost:10},{cost:20}],d).map(p=>p.cost)),30-d)
console.log('PASS receipt')
