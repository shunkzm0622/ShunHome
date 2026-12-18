
let financeMonth='',walletChoice=''
const walletColors=['#1654d8','#7140c8','#007e73','#be4761','#9d5416']
const displayCash=n=>masked?'••••••':money(n)
function wallets(){
 return db.wallets||[{name:'Ví chính',opening:0,color:0},{name:'Tiền mặt',opening:0,color:1}]
}
function walletName(i){return wallets()[i??0]?.name||'Ví chính'}
function walletField(id,label,i=0){
 return `<label>${label}<select id="${id}">${wallets().map((w,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(w.name)}</option>`).join('')}</select></label>`
}
function balances(){
 const b=wallets().map(w=>w.opening)
 for(const l of db.logs){
  const src=l.wallet??0
  if(l.kind==='Chuyển'){b[src]-=l.value;b[l.to]+=l.value}
  else b[src]+=l.kind==='Chi'?-l.value:l.value
 }
 return b
}
function stats(month){
 const cats=new Map()
 let income=0,spent=0
 const add=(name,n)=>cats.set(name,(cats.get(name)||0)+n)
 for(let l of db.logs){
  if(l.date.slice(0,7)!==month)continue
  if(l.kind==='Thu')income+=l.value
  if(l.kind!=='Chi')continue
  const own=l.personal??l.value
  spent+=own
  if(!l.items?.length){add(l.category||'Khác',own);continue}
  // Match the payer's remainder on each shared item to the family split.
  let parts=itemShares({...l,debts:l.debts||[]},-1),j=0
  for(const p of l.items)add(p.cat||'Khác',p.share?parts[j++].portion:p.cost)
 }
 return {income,spent,cats}
}
function editWallet(i){
 let w=wallets()[i]||{name:'',opening:0,color:wallets().length%5}
 modal(i==null?'Thêm ví':'Chỉnh sửa ví',`<form class=stack onsubmit="event.preventDefault();keepWallet(${i})">
 <label>Tên ví<input id=walletTitle maxlength=40 required value="${esc(w.name)}" placeholder="Ví dụ: Ngân hàng"></label>
 <label>Số dư ban đầu (đ)${number('opening',w.opening,-999999999999)}</label>
 <small>Số dư trước giao dịch đầu tiên của ví. Khoản này không tính vào thu nhập.</small>
 <label>Màu thẻ<select id=tone>${['Xanh dương','Tím','Xanh ngọc','Hồng','Nâu'].map((t,k)=>`<option value="${k}" ${w.color===k?'selected':''}>${t}</option>`).join('')}</select></label>
 <button class=primary>Lưu ví</button></form>`)
}
function keepWallet(i){
 const list=wallets(),name=$('#walletTitle').value.trim()
 if(!name||list.some((w,j)=>i!==j&&norm(name)===norm(w.name)))return alert('Tên ví trống hoặc đã được dùng.')
 list[i??list.length]={name,opening:+$('#opening').value,color:+$('#tone').value}
 db.wallets=list;save('Đã lưu ví')
}
function transfer(){
 modal('Chuyển giữa các ví',`<form class=stack onsubmit="event.preventDefault();postTransfer()">
 <div class=pair>${walletField('originWallet','Từ ví')}${walletField('destWallet','Đến ví',1)}</div>
 <label>Số tiền (đ)${number('moveAmount','',1)}</label><label>Ngày chuyển<input type=date required max="${today()}" id=moveDay value="${today()}"></label>
 <small>Chỉ ghi sổ trong Shun Home. Không thực hiện giao dịch ngân hàng.</small>
 <button class=primary>Ghi nhận chuyển ví</button></form>`)
}
function postTransfer(){
 const wallet=+$('#originWallet').value,to=+$('#destWallet').value,value=+$('#moveAmount').value
 if(wallet===to||!Number.isSafeInteger(value)||value<=0)return alert('Chọn hai ví khác nhau và số tiền hợp lệ.')
 if(value>balances()[wallet]&&!confirm('Số dư ví nguồn sẽ âm. Vẫn ghi nhận?'))return
 const date=$('#moveDay').value
 db.logs.unshift({kind:'Chuyển',name:'Chuyển ví',wallet,to,value,date});financeMonth=date.slice(0,7);save('Đã ghi nhận chuyển ví')
}
function transaction(){
 modal('Thêm thu chi',`<form class=stack onsubmit="event.preventDefault();post()">
 <div class=pair><label>Loại<select id=kind onchange="document.getElementById('spendCat').hidden=this.value==='Thu'"><option>Chi</option><option>Thu</option></select></label>${walletField('txWallet','Ví')}</div>
 <label>Nội dung<input id=desc required maxlength=100></label>
 <div class=pair><label>Số tiền (đ)${number('value','',1)}</label><label>Ngày<input type=date max="${today()}" required value="${today()}" id=txDay></label></div>
 <label id=spendCat>Danh mục chi<select id=txCat>${options(spendingCategories(),'Khác')}</select></label>
 <button class=primary>Ghi nhận</button></form>`)
}
function spendingCategories(){
 return [...new Set(['Ăn uống','Đi lại','Điện nước','Nhà ở','Giải trí','Sức khỏe',...db.cats,...db.logs.map(l=>l.category).filter(Boolean),'Khác'])]
}
function post(){
 let kind=$('#kind').value,date=$('#txDay').value
 db.logs.unshift({name:$('#desc').value.trim(),kind,date,wallet:+$('#txWallet').value,category:kind==='Chi'?$('#txCat').value:'',value:+$('#value').value})
 financeMonth=date.slice(0,7);walletChoice='';save()
}
function showBudget(){
 const m=financeMonth,b=db.budgets?.[m]||{}
 let names=[...new Set([...spendingCategories(),...stats(m).cats.keys(),...Object.keys(b.cats||{})])]
 modal('Ngân sách '+m.split('-').reverse().join('/'),`<form class=stack onsubmit="event.preventDefault();storeBudget()">
 <label>Tổng hạn mức tháng (đ)${number('monthLimit',b.total||'')}</label>
 <small>Để trống hoặc nhập 0 để bỏ hạn mức. Mỗi danh mục có thể đặt giới hạn riêng.</small>
 <div class=pair>${names.map((n,i)=>`<label>${esc(n)}<input data-category="${esc(n)}" type=number min=0 max=999999999999 inputmode=numeric value="${Object.hasOwn(b.cats||{},n)?b.cats[n]:''}"></label>`).join('')}</div>
 <button class=primary>Lưu ngân sách</button></form>`)
 $('#monthLimit').required=false
}
function storeBudget(){
 db.budgets??={}
 db.budgets[financeMonth]={total:+$('#monthLimit').value,cats:Object.fromEntries(Array.from(dlg.querySelectorAll('[data-category]')).filter(e=>+e.value>0).map(e=>[e.dataset.category,+e.value]))}
 save('Đã lưu ngân sách')
}
function budgetMeter(n,limit){
 const percent=Math.round(n/limit*100),over=n>limit
 return `<div class=meter><div style="width:${masked?0:Math.min(100,percent)}%;background:${over?'#c43146':percent>=80?'#dd8202':'#2268eb'}"></div></div><small class="${over?'excess':''}">${masked?'••••••':percent+'% · '+(over?'Vượt ':'Còn ')+money(Math.abs(limit-n))+' / '+money(limit)}</small>`
}
function shiftMonth(m,n){
 const d=new Date(m+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+n)
 return d.toISOString().slice(0,7)
}
function reportPanel(){
 const m=financeMonth,s=stats(m),b=db.budgets?.[m]||{},previous=stats(shiftMonth(m,-1))
 let series=Array.from({length:6},(_,i)=>{let key=shiftMonth(m,i-5);return {key,...stats(key)}})
 const high=Math.max(1,...series.flatMap(x=>[x.income,x.spent]))
 const names=[...new Set([...s.cats.keys(),...Object.keys(b.cats||{})])].sort((a,c)=>(s.cats.get(c)||0)-(s.cats.get(a)||0))
 return `<section><div class=row><h2>Thu chi cá nhân</h2><input type=month value="${m}" aria-label="Tháng báo cáo" class=monthPick onchange="if(this.value)pickMonth(this.value)"></div>
 <div class="pair space"><div><small>Thu nhập</small><b class=green>${displayCash(s.income)}</b></div><div><small>Chi cá nhân</small><b class=excess>${displayCash(s.spent)}</b></div></div>
 <div class="row subtotal"><span>Thu trừ chi</span><b>${displayCash(s.income-s.spent)}</b></div>
 ${masked?'':`<div class=trend>${series.map(x=>`<button title="Thu ${money(x.income)} · Chi ${money(x.spent)}" onclick="pickMonth('${x.key}')" class="${x.key===m?'chosen':''}"><span><i style="height:${100*x.income/high}%"></i><i style="height:${100*x.spent/high}%"></i></span>${x.key.slice(5)}/${x.key.slice(2,4)}</button>`).join('')}</div><small><b class=green>● Thu</b>　<b class=excess>● Chi</b>　·　Chọn cột để xem tháng</small>`}
 <small class=compact>Chi ${s.spent===previous.spent?'bằng tháng trước':(s.spent>previous.spent?'tăng ':'giảm ')+displayCash(Math.abs(s.spent-previous.spent))+' so với tháng trước'}.</small>
 <div class="row space"><h2>Ngân sách tháng</h2>${btn(b.total||Object.keys(b.cats||{}).length?'Chỉnh sửa':'Đặt hạn mức','showBudget()','sliders-horizontal','link')}</div>
 ${b.total?budgetMeter(s.spent,b.total):'<small>Chưa đặt tổng hạn mức.</small>'}
 ${names.map(name=>{const n=s.cats.get(name)||0,limit=Object.hasOwn(b.cats||{},name)&&b.cats[name];return `<div class=space><div class=row><span>${esc(name)}</span><b>${displayCash(n)}</b></div>${limit?budgetMeter(n,limit):`<div class=meter><div style="width:${!masked&&s.spent?100*n/s.spent:0}%"></div></div>`}</div>`}).join('')}
 <small>Chỉ tính phần bạn chịu sau khi chia bill. Chuyển ví và tiền hoàn trả không tính vào thu chi.</small></section>`
}
function pickMonth(m){financeMonth=m;render()}
function toggleWalletPeekMask(){
 const before=document.querySelector('shun-wallet-stack')?.viewState?.()
 masked=!masked;render()
 document.querySelector('shun-wallet-stack')?.restoreViewState?.(before)
}
function walletPeekPayload(){
 const list=wallets(),b=balances(),hide=masked===true
 const logs=db.logs.map((l,id)=>({l,id})).sort((a,b)=>String(b.l.date||'').localeCompare(String(a.l.date||''))||b.id-a.id)
 const fmt=n=>hide?'••••••':Number.isSafeInteger(n)?money(n):'—'
 return {total:fmt(sum(b)),masked:hide,accounts:list.map((w,i)=>({
  id:i,name:String(w.name||'Ví'),amount:fmt(b[i]),color:Number.isSafeInteger(w.color)?w.color:0,
  entries:logs.filter(({l})=>(l.wallet??0)===i||(l.kind==='Chuyển'&&l.to===i)).slice(0,2).map(({l,id})=>{
   const incoming=l.kind==='Thu'||(l.kind==='Chuyển'&&l.to===i),transfer=l.kind==='Chuyển'
   const date=String(l.date||''),dateLabel=/^\d{4}-\d{2}-\d{2}$/.test(date)?shortDate(date):date
   return {id,title:String(l.name||(transfer?'Chuyển ví':l.kind)||'Giao dịch'),detail:(transfer?'Chuyển ví':incoming?'Thu':'Chi')+(dateLabel?' · '+dateLabel:''),symbol:transfer?'↔':incoming?'+':'−',amount:hide?'••••••':Number.isSafeInteger(l.value)?(incoming?'+':'−')+fmt(Math.abs(l.value)):'—'}
  })
 }))}
}
function walletPanel(){
 const b=balances()
 return `<section class=walletSection><div class=row><h2>Ví của tôi</h2>${btn('Thêm ví','editWallet()','plus','link')}</div>
 <div class="deck walletStackDeck" style="padding:0"><shun-wallet-stack data-snapshot="${esc(JSON.stringify(walletPeekPayload()))}"><div class=deck>${wallets().map((w,i)=>`<button onclick="editWallet(${i})" style="--tint:${walletColors[w.color]}">${icon('wallet')}<span class=grow>${esc(w.name)}</span>${displayCash(b[i])} ${icon('pencil')}</button>`).join('')}
 <div class=totalCard><div class=row>Tổng số dư ${btn(masked?'Hiện':'Ẩn','masked=!masked;render()',masked?'eye-off':'eye','link')}</div><strong>${displayCash(sum(b))}</strong></div></div></shun-wallet-stack></div>
 <div class="pair walletActionRail">${btn('Thêm thu chi','transaction()','plus','primary')}${btn('Chuyển ví','transfer()','arrow-right-left')}</div></section>`
}
function walletNote(l){return esc(walletName(l.wallet))+(l.kind==='Chuyển'?' → '+esc(walletName(l.to)):'')}
function moveRecord(i){
 db.logs[i].wallet=+$('#reassign').value
 save('Đã đổi ví')
}
function financeHistory(){
 let records=db.logs.map((l,i)=>({l,i})).filter(({l})=>l.date.startsWith(financeMonth)&&(walletChoice===''||(l.wallet??0)===+walletChoice||l.to===+walletChoice)).sort((a,b)=>b.l.date.localeCompare(a.l.date))
 return `<section><div class=row><h2>Giao dịch · ${financeMonth.split('-').reverse().join('/')}</h2><select class=monthPick aria-label="Lọc theo ví" onchange="walletChoice=this.value;render()"><option value="">Tất cả ví</option>${wallets().map((w,i)=>`<option value=${i} ${String(i)===walletChoice?'selected':''}>${esc(w.name)}</option>`).join('')}</select></div>
 ${records.map(({l,i})=>`<div class=line><span class=badge>${icon(l.kind==='Chuyển'?'arrow-right-left':l.kind==='Chi'?'shopping-bag':'arrow-down-left')}</span><div><b>${esc(l.name)}</b><small>${shortDate(l.date)} · ${walletNote(l)}</small></div>${btn((l.kind==='Chuyển'?'↔ ':l.kind==='Chi'?'−':'+')+displayCash(l.value)+' ›',`detail(${i})`,'','link')}</div>`).join('')||'<small class=space>Tháng này chưa có giao dịch phù hợp.</small>'}</section>`
}
function financePage(family){
 financeMonth||=today().slice(0,7)
 if(!wallets()[walletChoice])walletChoice=''
 return `<div class="layout finances"><div class=stack>${walletPanel()}${family}${financeHistory()}</div><div class=stack>${reportPanel()}</div></div>`
}

function budgetPreview(){
 const current=today().slice(0,7),b=db.budgets?.[current]
 if(!b?.total&&!Object.keys(b?.cats||{}).length)return ''
 const {spent,cats}=stats(current)
 const exceeded=Object.entries(b.cats||{}).filter(([c,v])=>(cats.get(c)||0)>v)
 return `<section><div class=row><h2>Ngân sách tháng này</h2>${btn('Xem chi tiết',"go(3)",'arrow-right','link')}</div>
 ${b.total?budgetMeter(spent,b.total):''}
 ${exceeded.map(([c,v])=>`<small class=excess>${esc(c)} · Vượt ${displayCash(cats.get(c)-v)}</small>`).join('')}
 </section>`
}
