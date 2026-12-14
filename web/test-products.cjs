const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const ctx={TextEncoder,TextDecoder,BigInt,db:{stock:[{barcode:'0036000291452'},{}]}}
ctx.window=ctx;ctx.self=ctx;ctx.addEventListener=()=>{}
try{
for(const file of ['zxing','products'])vm.runInNewContext(fs.readFileSync('public/'+file+'.js','utf8'),ctx)
assert.equal(ctx.validGTIN('4006381333931'),true)
assert.equal(ctx.validGTIN('4006381333930'),false)
assert.equal(ctx.validGTIN('96385074'),true)
assert.equal(ctx.validGTIN('036000291452'),true)
assert.equal(ctx.findGTIN('036000291452'),0)
assert.equal(ctx.findGTIN('4006381333931'),-1)
const L='0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' ')
const R=i=>L[i].split('').map(x=>1-x).join('')
const bars='000000000000101'+[...'006381'].map((v,i)=>'LGLLGG'[i]==='L'?L[v]:[...R(v)].reverse().join('')).join('')+'01010'+[...'333931'].map(R).join('')+'101000000000000'
let w=bars.length*4,h=140,gray=Uint8ClampedArray.from({length:w*h},(_,i)=>bars[Math.floor(i%w/4)]==='1'?0:255)
assert.equal(ctx.decodePixels(gray,w,h,true),'4006381333931')
// A historical barcode must offer the existing record instead of creating a duplicate.
ctx.db.stock[0]={barcode:'0036000291452',name:'Dầu ăn',q:0,unit:'chai',photo:'saved.jpg'}
const field={value:'036000291452',dataset:{index:'undefined'}},box={dataset:{},innerHTML:''}
ctx.$=q=>q==='#gtin'?field:box
ctx.art=p=>p.photo
ctx.esc=s=>String(s)
ctx.btn=(title,action)=>title+' '+action
ctx.paint=()=>{}
assert.equal(ctx.suggestExistingCode(),true)
assert.match(box.innerHTML,/Lịch sử/)
assert.match(box.innerHTML,/saved.jpg/)
assert.match(box.innerHTML,/reviveProduct\(0\)/)
field.dataset.index='0'
assert.equal(ctx.suggestExistingCode(),false)
assert.equal(box.innerHTML,'')
console.log('PASS EAN-13 pixels, checksum, duplicate code')
}catch(e){console.log(e.message,e.stack.split('\n').slice(-6));process.exitCode=1}
