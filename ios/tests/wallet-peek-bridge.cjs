'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const swift = fs.readFileSync(path.join(__dirname,'../ShunHome/WalletPeekBridge.swift'),'utf8');
const script = swift.match(/static let snapshotScript = #"""([\s\S]*?)"""#/)[1];
const fixture = {
  wallets: [{name:'Ví chung',color:0},{name:'Tiền mặt',color:1},{name:'Tiết kiệm',color:2},{name:'Ví 4',color:3}],
  logs: [
    {kind:'Thu',name:'Lương',value:3000000,wallet:0,date:'2026-12-01'},
    {kind:'Chuyển',name:'Chuyển ví',value:200000,wallet:0,to:1,date:'2026-12-02'},
    {kind:'Chi',name:'Thực phẩm',value:40000,wallet:1,date:'2026-12-03'}
  ],
  balances:[2800000,160000,0,0]
};
function read(masked,demo, data=fixture) {
  const globals = { wallets:()=>data.wallets,balances:()=>data.balances,db:{logs:data.logs},
    money:n=>n.toLocaleString('vi-VN')+' ₫',masked,demo,shortDate:s=>s.split('-').reverse().join('/') };
  return JSON.parse(vm.runInNewContext(script,globals));
}
const before=JSON.stringify(fixture);
const snapshot=read(false,false);
assert.equal(snapshot.accounts.length,4);
assert.equal(snapshot.total,'2.960.000 ₫');
assert.equal(snapshot.accounts[0].entries[0].amount,'−200.000 ₫');
assert.equal(snapshot.accounts[1].entries[1].amount,'+200.000 ₫');
assert.equal(snapshot.accounts[1].entries[0].detail,'Chi · 03/12/2026');
assert.equal(snapshot.accounts[2].entries.length,0);
const hidden=read(true,true);
assert.equal(hidden.masked,true); assert.equal(hidden.demo,true);
assert.equal(hidden.total,'••••••');
for(const w of hidden.accounts) {
  assert.equal(w.amount,'••••••');
  for(const e of w.entries) assert.equal(e.amount,'••••••');
}
assert.equal(read(false,false,{wallets:[],logs:[],balances:[]}).accounts.length,0);
assert.equal(vm.runInNewContext(script,{}),null);
assert.equal(vm.runInNewContext(script,{wallets:()=>[], balances:()=>[NaN], db:{logs:[]},money:String,masked:false}), null);
assert.equal(JSON.stringify(fixture),before);
console.log('Wallet peek bridge checks passed');
