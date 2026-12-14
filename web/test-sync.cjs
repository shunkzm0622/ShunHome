const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const source=fs.readFileSync('public/sync.js','utf8')
let cloud={rev:0},calls=0
const fetch=async(path,opts)=>{
 calls++
 if(opts.body){
  let req=JSON.parse(opts.body)
  if(req.rev!==cloud.rev)return {status:409}
  cloud={rev:cloud.rev+1,data:req.data}
 }
 return {ok:true,status:200,json:async()=>structuredClone(cloud)}
}
function device(){
 let localStorage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}}
 let ctx=vm.createContext({localStorage,fetch,db:{logs:[],cats:[],members:['Tôi'],stock:[]},demo:false,document:{querySelectorAll:()=>[]},dlg:{open:false,close(){}},render(){},load(){ctx.db=JSON.parse(localStorage['shun-real1'])},setTimeout,AbortSignal,confirm:()=>true,queueMicrotask})
 vm.runInContext(source,ctx)
 return ctx
}
async function test(){
 let a=device(),b=device()
 a.demo=true;await a.syncNow(true);assert.equal(calls,0)
 a.demo=false;a.db.logs.push('A');a.localStorage['shun-real1']=JSON.stringify(a.db)
 await a.syncNow(true);assert.equal(cloud.rev,1)
 await b.syncNow(true);assert.equal(b.db.logs[0],'A')
 for(let [d,name] of [[a,'B'],[b,'C']]){
  d.db.logs.push(name);d.localStorage['shun-real1']=JSON.stringify(d.db);d.setState({rev:1,dirty:true})
 }
 await a.syncNow();await b.syncNow()
 assert.equal(cloud.rev,2);assert.equal(cloud.data.logs[1],'B')
 assert.equal(b.db.logs[1],'C');assert.ok(vm.runInContext('conflict',b))
 b.chooseCloud();assert.equal(b.db.logs[1],'B')
 assert.ok(Object.keys(b.localStorage).some(k=>k.startsWith('shun-reserve-')))
 console.log('PASS sync, conflicts, backup, demo isolation')
}
test().catch(e=>{console.error(e);process.exitCode=1})
