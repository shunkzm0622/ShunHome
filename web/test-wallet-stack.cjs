const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const mod={exports:{}};vm.runInNewContext(fs.readFileSync('public/wallet-stack.js','utf8'),{module:mod});const m=mod.exports
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`)
eq(m.rest(0,null,3).y,100);eq(m.rest(1,null,3).y,152);eq(m.rest(2,null,3).y,204);eq(m.rest(2,2,3).y,97)
eq(m.spring(0,204,97,12).velocity,12);eq(m.spring(3.2,204,97,0,14.6,.72).value,97)
for(let count=1;count<=3;count++){
 const index=count-1,initial=m.settled(count,null,10),touch={initial,index,start:10,lastInput:10.1,side:0,dx:0,dy:-70,vy:-450}
 assert.equal(m.destination(touch),index)
 const move=m.releaseTouch(touch,count,10.1);assert.equal(move.to,index)
 eq(m.moveFrame(move,count,13.3).poses[index].y,97)
 const close={initial:m.settled(count,index,14),index,start:14,lastInput:14.1,side:0,dx:0,dy:65,vy:400}
 assert.equal(m.destination(close),null);assert.equal(m.releaseTouch(close,count,14.1).to,null)
 assert.equal(m.releaseTouch(touch,count,10.1,true).to,null)
 for(let i=0;i<=192;i++){
  const frame=m.moveFrame(move,count,10.1+i/60)
  assert.equal(frame.poses.length,count)
  for(const p of frame.poses)assert.ok(Number.isFinite(p.y)&&Number.isFinite(p.velocity)&&Number.isFinite(p.width))
 }
}
const code=['receipt','finance','app'].map(x=>fs.readFileSync('public/'+x+'.js','utf8')).join('\n')
const storage={getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}},el={}
const ctx={assert,noteWrite(){},syncNow(){},syncControls(){return ''},startSync(){},syncLabel(){},statusText:'',state(){},document:{querySelector:q=>el[q]??={showModal(){},close(){},querySelectorAll:()=>[]},querySelectorAll:()=>[]},localStorage:storage,lucide:{createIcons(){}},structuredClone,scrollTo(){},clearTimeout(){},setTimeout(){},alert(){},confirm:()=>true}
vm.runInNewContext(code+`
 db.wallets=[{name:'Ví chung',opening:3000000,color:0},{name:'Tiền mặt',opening:0,color:1},{name:'Tiết kiệm',opening:0,color:2},{name:'Ví 4 <test>',opening:0,color:3}]
 db.logs=[{kind:'Chuyển',name:'Chuyển ví',wallet:0,to:1,value:200000,date:'2026-12-02'},{kind:'Chi',name:'Thực phẩm',wallet:1,value:40000,date:'2026-12-03'}]
 const orig=JSON.stringify(db),p=walletPeekPayload()
 assert.equal(p.accounts.length,4)
 assert.equal(p.total,'2.960.000 ₫')
 assert.equal(p.accounts[0].entries[0].amount,'−200.000 ₫')
 assert.equal(p.accounts[1].entries[1].amount,'+200.000 ₫')
 assert.equal(p.accounts[2].entries.length,0)
 assert.ok(walletPanel().includes('shun-wallet-stack'))
 assert.ok(walletPanel().includes('&lt;test>'))
 masked=true
 const hidden=walletPeekPayload()
 assert.equal(hidden.total,'••••••')
 assert.ok(hidden.accounts.every(a=>a.amount==='••••••'&&a.entries.every(e=>e.amount==='••••••')))
 assert.equal(JSON.stringify(db),orig)
`,ctx)
console.log('PASS wallet peek springs, drag release/cancel, masks, transfers, 4+ wallets, non-mutating payload')
