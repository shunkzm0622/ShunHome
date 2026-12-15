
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
  if(l.household?.state==='pending'){for(const p of l.items)add(p.cat||'Khác',p.cost);continue}
  if(l.household?.state==='closed'){let j=0;for(const p of l.items){const line=p.share?l.household.lines[j++]:null;add(p.cat||'Khác',line?sum(line.allocations.filter(a=>l.household.ownNames.includes(a.name)).map(a=>a.amount)):p.cost)}continue}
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
function transaction(deferred=false){
 modal('Thêm thu chi',`<form class=stack onsubmit="event.preventDefault();post()">
 <div class=pair><label>Loại<select id=kind onchange="document.getElementById('spendCat').hidden=this.value==='Thu';document.getElementById('txHousehold').hidden=this.value==='Thu'"><option>Chi</option><option>Thu</option></select></label>${walletField('txWallet','Ví')}</div>
 <label>Nội dung<input id=desc required maxlength=100></label>
 <div class=pair><label>Số tiền (đ)${number('value','',1)}</label><label>Ngày<input type=date max="${today()}" required value="${today()}" id=txDay></label></div>
 <label id=spendCat>Danh mục chi<select id=txCat>${options(spendingCategories(),'Khác')}</select></label>
 ${householdFields("tx")}<button class=primary>Ghi nhận</button></form>`)
 if(deferred){$('#txDeferred').checked=true;$('#txPeople').hidden=false}
}
function spendingCategories(){
 return [...new Set(['Ăn uống','Đi lại','Điện nước','Nhà ở','Giải trí','Sức khỏe',...db.cats,...db.logs.map(l=>l.category).filter(Boolean),'Khác'])]
}
function post(){
 let kind=$('#kind').value,date=$('#txDay').value
 const log={name:$('#desc').value.trim(),kind,date,wallet:+$('#txWallet').value,category:kind==='Chi'?$('#txCat').value:'',value:+$('#value').value}
 if(kind==='Chi'&&$('#txDeferred')?.checked){
  try{markHousehold(log,[{name:log.name,cost:log.value,share:true}],chosenHousehold('tx'))}catch(e){return alert(e.message)}
  financeTab='household';householdMonth='all'
 }
 db.logs.unshift(log)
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
function walletPanel(){
 const b=balances()
 return `<section><div class=row><h2>Ví của tôi</h2>${btn('Thêm ví','editWallet()','plus','link')}</div>
 <div class=deck>${wallets().map((w,i)=>`<button onclick="editWallet(${i})" style="--tint:${walletColors[w.color]}">${icon('wallet')}<span class=grow>${esc(w.name)}</span>${displayCash(b[i])} ${icon('pencil')}</button>`).join('')}
 <div class=totalCard><div class=row>Tổng số dư ${btn(masked?'Hiện':'Ẩn','masked=!masked;render()',masked?'eye-off':'eye','link')}</div><strong>${displayCash(sum(b))}</strong></div></div>
 <div class=pair>${btn('Thêm thu chi','transaction()','plus','primary')}${btn('Chuyển ví','transfer()','arrow-right-left')}</div></section>`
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
 return `<div class="pair space">${btn("Tổng quan","financeTab=\'overview\';render()", "",financeTab==="overview"?"primary":"")}${btn("Nhà chung","financeTab=\'household\';render()", "",financeTab==="household"?"primary":"")}</div>`+(financeTab==="household"?householdPanel():`<div class="layout finances"><div class=stack>${walletPanel()}${family}${financeHistory()}</div><div class=stack>${reportPanel()}</div></div>`)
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

/* Month-end household expenses. The original payment stays in the wallet ledger;
   only receivables are deferred. No second expense or stock movement at closing. */
let financeTab='overview', householdMonth='all'
function householdMembers(){return db.members.filter((n,i,a)=>a.indexOf(n)===i)}
function householdFields(prefix){
 const names=householdMembers()
 return `<div id="${prefix}Household"><label class="flex"><input type=checkbox id="${prefix}Deferred" onchange="document.getElementById('${prefix}People').hidden=!this.checked"> Chia vào cuối tháng (Nhà chung)</label><div id="${prefix}People" hidden><small>Chi cho thành viên nào?</small><div class="flex wrap">${names.map((n,i)=>`<label><input type=checkbox data-household-person="${prefix}" value="${i}" checked ${i===0?'disabled':''}> ${esc(n)}</label>`).join('')}</div><small>Đã chi tiền nhưng chưa ghi công nợ phải thu.</small></div></div>`
}
function chosenHousehold(prefix){return Array.from(document.querySelectorAll('[data-household-person="'+prefix+'"]:checked'),e=>householdMembers()[Number(e.value)]).filter(Boolean)}
function householdPlan(items,names){
 names=[...new Set(names)]
 if(names.length<2)throw Error('Chọn ít nhất hai thành viên.')
 const payer=names[0],own=new Set([payer])
 if(['Tôi','Tài','Hoài'].includes(payer))for(const n of names)if(['Tôi','Tài','Hoài'].includes(n))own.add(n)
 const totals=new Map(),lines=[]
 for(const p of items){
  if(!p.share)continue
  if(!Number.isSafeInteger(p.cost)||p.cost<0)throw Error('Số tiền không hợp lệ.')
  const base=Math.floor(p.cost/names.length),rem=p.cost%names.length
  const allocations=names.map((name,i)=>({name,amount:base+Number(i<rem)}))
  for(const a of allocations)totals.set(a.name,(totals.get(a.name)||0)+a.amount)
  lines.push({name:p.name,cost:p.cost,allocations})
 }
 const debts=names.filter(n=>!own.has(n)).map(name=>({name,amount:totals.get(name)||0,left:totals.get(name)||0})).filter(d=>d.amount>0)
 return {names,ownNames:[...own],lines,debts,due:debts.reduce((n,d)=>n+d.amount,0)}
}
function markHousehold(log,items,names){
 const plan=householdPlan(items,names)
 if(!plan.lines.length||!plan.lines.some(x=>x.cost>0))throw Error('Chọn khoản chi cần chia.')
 log.household={state:'pending',month:log.date.slice(0,7),...plan}
 log.debts=[];log.due=0;log.personal=log.value
 return log
}
function householdRecords(month=householdMonth){return db.logs.map((l,i)=>({l,i})).filter(({l})=>l.kind==='Chi'&&l.household?.state==='pending'&&(month==='all'||l.household.month===month))}
function householdDetail(i){
 const l=db.logs[i],h=l?.household;if(!h)return
 modal(esc(l.name),`<small>${shortDate(l.date)} · ${h.state==='pending'?'Chờ chia cuối tháng':'Đã chốt tháng'}</small><div class="row space"><b>Tổng đã chi</b><b>${displayCash(l.value)}</b></div>${h.lines.map(p=>`<section class="space"><div class=row><b>${esc(p.name)}</b><b>${displayCash(p.cost)}</b></div>${p.allocations.map(a=>`<div class="row compact"><span>${esc(a.name)}</span><b>${displayCash(a.amount)}</b></div>`).join('')}</section>`).join('')}<div class="row subtotal"><b>${h.state==='pending'?'Dự kiến phải thu':'Phải thu khi chốt'}</b><b>${displayCash(h.due)}</b></div>`)
}
function closeHouseholdMonth(month){
 if(!/^\d{4}-\d{2}$/.test(month))return
 const rows=householdRecords(month)
 if(!rows.length)return
 if(!confirm('Chốt '+rows.length+' khoản Nhà chung tháng '+month.split('-').reverse().join('/')+'? Công nợ sẽ được chuyển sang chia bill gia đình; không trừ ví lần nữa.'))return
 for(const {l} of rows){
  const h=l.household
  l.debts=h.debts.map(d=>({...d}));l.due=h.due;l.personal=l.value-h.due
  h.state='closed';h.closedAt=new Date().toISOString()
 }
 period='all';financeTab='overview';save('Đã chốt Nhà chung và chuyển công nợ')
}
function householdPanel(){
 const all=householdRecords('all'),months=[...new Set(all.map(({l})=>l.household.month))].sort().reverse(),rows=householdRecords()
 return `<div class="stack"><section class=hero><div class=row><div><h2>Nhà chung</h2><small>${rows.length} khoản chờ chia cuối tháng</small></div>${btn('Thêm khoản chi','transaction(true)','plus','primary')}</div><div class="row space"><label>Thời gian<select onchange="householdMonth=this.value;render()"><option value="all">Tất cả thời gian</option>${months.map(m=>`<option value="${m}" ${m===householdMonth?'selected':''}>${m.split('-').reverse().join('/')}</option>`).join('')}</select></label><div><small>Tổng chi chung</small><div class=big>${displayCash(sum(rows.map(({l})=>sum(l.household.lines.map(p=>p.cost)))))}</div></div></div></section>
 <section><div class=row><b>Mục chi</b><b>Thành tiền</b></div>${rows.map(({l,i})=>`<button class="person" onclick="householdDetail(${i})"><span class=grow><b>${esc(l.name)}</b><small>${shortDate(l.date)} · ${esc(l.category||'Hóa đơn')}</small><small class=green>${l.household.names.map(n=>'✓ '+esc(n)).join('　')}</small></span><b>${displayCash(sum(l.household.lines.map(p=>p.cost)))}</b>${icon('chevron-right')}</button>`).join('')||'<p>Chưa có khoản chi chờ chia.</p>'}</section>
 ${months.filter(m=>householdMonth==='all'||m===householdMonth).map(m=>`<section class=stack><div class=row><b>Tháng ${m.split('-').reverse().join('/')}</b><b>${displayCash(sum(householdRecords(m).map(({l})=>l.household.due)))}</b></div><small>Dự kiến cần thu khi chốt. Các bill cũ chưa thu vẫn giữ nguyên.</small>${btn('Chốt chia bill tháng '+m.split('-').reverse().join('/'),"closeHouseholdMonth('"+m+"')",'check','primary')}</section>`).join('')}</div>`
}
