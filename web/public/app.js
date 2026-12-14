
const $=q=>document.querySelector(q),dlg=$('dialog'),money=n=>n.toLocaleString('vi-VN')+' ₫',sum=a=>a.reduce((s,n)=>s+n,0),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),icon=n=>`<i data-lucide="${n}"></i>`,btn=(title,action,ico='',cls='')=>`<button type=button class="${cls}" onclick="${action}" aria-label="${title}">${ico?icon(ico):''}${title}</button>`,paint=()=>lucide.createIcons()
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
let page=0, demo=localStorage.mode!=='real',masked=false,timer,db,filter='',cat='',draft=[],stockHistory=false
const key=()=>demo?'shun-demo1':'shun-real1'
function load(){
 db=JSON.parse(localStorage.getItem(key())||'null')||{stock:[],members:['Tôi'],cats:['Nhà bếp','Gia dụng','Cá nhân','Khác'],logs:[]}
 if(demo&&!localStorage.getItem(key())){
 db.members=['Tài','An','Minh','Linh']
 db.stock=['Dầu ăn','Nước giặt','Khăn giấy','Dầu gội','Giấy vệ sinh','Mì gói'].map((name,i)=>({name,q:[2,1,3,2,2,5][i],unit:['chai','túi','hộp','chai','cuộn','gói'][i],cat:db.cats[[0,1,1,2,1,0][i]],min:[1,1,1,1,2,1][i]}))
 db.logs=['Ăn uống','Tiền điện','Chi tiêu khác','Tiền lương'].map((name,i)=>({name,date:today(),kind:i===3?'Thu':'Chi',value:[390000,480000,5630000,25000000][i]}))
 }
}
function save(msg='Đã lưu'){
 try{localStorage.setItem(key(),JSON.stringify(db));noteWrite()}catch{load();alert('Không thể lưu. Kiểm tra dung lượng trình duyệt.');return}
 dlg.close();render();$('#notice').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',2200)
}
function modal(title,body){dlg.innerHTML=`<div class="row top"><h2>${title}</h2>${btn('Đóng','dlg.close()','x','link')}</div>${body}`;dlg.showModal();dlg.scrollTop=0;paint()}
function go(n){if(n===3){walletChoice='';financeMonth=today().slice(0,7)}if(n===2)return receipt();page=n;filter=cat='';stockHistory=false;render();scrollTo(0,0)}
function switchMode(){financeMonth=walletChoice='';period=today().slice(0,7);demo=!demo;localStorage.mode=demo?'demo':'real';load();go(0);syncNow()}
function art(p){
 if(p.photo)return '<img class=pic src="'+esc(p.photo)+'" referrerpolicy="no-referrer" alt="'+esc(p.name)+'">'

 let name=p.name.toLowerCase(),k=/khăn|giấy/.test(name)?1:/giặt|mì/.test(name)?2:0,c=/dầu ăn/.test(name)?'#ffad00':/gội/.test(name)?'#009458':/mì/.test(name)?'#ec4428':k===1?'#359bb4':'#126bea'
 let id='g'+Math.random().toString(36).slice(2)
 return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}"><stop stop-color="${c}"/><stop offset=".28" stop-color="white" stop-opacity=".44"/><stop offset=".6" stop-color="${c}"/><stop offset="1" stop-color="#132547" stop-opacity=".35"/></linearGradient></defs><ellipse cx="50" cy="92" rx="32" ry="4" fill="#33466516"/><g fill="${c}">${k===1?'<path fill="white" d="M40 50L25 20Q42 32 57 12L75 25L58 52"/><rect x="9" y="42" width="82" height="45" rx="7"/>':k===2?'<path d="M17 15L84 12L79 48L87 88Q50 95 13 88L22 48Z"/><path stroke="white" stroke-width="3" d="M20 21L81 19"/>':'<rect x="39" y="5" width="22" height="16" rx="4"/><path d="M39 22H61C62 35 74 26 74 48V83Q74 92 65 92H35Q26 92 26 83V48C26 26 38 35 39 22"/>'}</g><rect x="${k?19:27}" y="${k===1?43:38}" width="${k?62:46}" height="47" rx="8" fill="url(#${id})"/><path d="M26 65Q49 39 74 54Q49 81 26 65" fill="white" opacity=".9"/><circle cx="50" cy="59" r="7" fill="${c}"/></svg>`
}
function adjust(i,n){let p=db.stock[i];if(p.q+n<0)return;p.q+=n;save(p.q===0?'Đã chuyển sản phẩm sang Lịch sử':'Đã cập nhật tồn kho')}
function setStockHistory(value){stockHistory=value;filter=cat='';render()}
function visibleStock(p){return stockHistory?Number(p.q)===0:Number(p.q)>0}
function reviveProduct(i){if(!db.stock[i]||Number(db.stock[i].q)!==0)return;edit(i);$('#pq').value=1}
function products(){
 return db.stock.map((p,i)=>visibleStock(p)&&(p.name.toLowerCase().includes(filter.toLowerCase())||p.barcode?.includes(filter.trim()))&&(!cat||p.cat===cat)?`<div class="tile" style="--bg:${['#ffe2b5','#c5dcff','#d1ecdf','#ebd8ff','#ffdcdb','#ceeaff'][i%6]}">${art(p)}<div><b>${esc(p.name)}</b></div><small class="${p.q<=p.min?'orange':''}">${p.q} ${esc(p.unit)}${p.q<=p.min?' · '+(p.q?'Sắp hết':'Đã hết'):''}</small><div class=row>${stockHistory?btn('Dùng lại',`reviveProduct(${i})`,'rotate-ccw','primary')+btn('Sửa',`edit(${i})`):btn('−',`adjust(${i},-1)`)+btn('Sửa',`edit(${i})`)+btn('+',`adjust(${i},1)`)}</div></div>`:'').join('')||(stockHistory?'<p>Chưa có sản phẩm hết tồn kho.</p>':'<p>Chưa có sản phẩm còn tồn kho.</p>')
}
function render(){
 $('header').innerHTML=`<div class=logo>${icon('house')} Shun Home</div><nav>${['Tổng quan','Kho đồ','Thêm','Tài chính','Cài đặt'].map((t,i)=>`<button aria-label="${t}" onclick="go(${i})" class="${i===2?'primary':page===i?'active':''}">${icon(['layout-dashboard','package','plus','wallet','settings'][i])}<span>${t}</span></button>`).join('')}</nav>${btn(demo?'Dữ liệu mẫu':'Cá nhân','go(4)','user-round','glass')}`
 let logs=db.logs,month=logs.filter(l=>l.date.startsWith(today().slice(0,7))),income=sum(month.filter(l=>l.kind==='Thu').map(l=>l.value)),expense=sum(month.filter(l=>l.kind==='Chi').map(l=>l.personal??l.value)),cash=sum(balances()),low=db.stock.map((p,i)=>({...p,i})).filter(p=>p.q<=p.min),fmt=n=>masked?'••••••':money(n)
 let hero=`<section class=hero><svg viewBox="0 0 600 230" preserveAspectRatio="none">${Array.from({length:32},(_,i)=>`<path fill="none" stroke="white" opacity=".15" d="M200 250Q300 ${80+i*6} 420 ${67+i*4} T700 ${i*10}"/>`).join('')}</svg><div class=row>Số dư hiện tại ${btn(masked?'Hiện':'Ẩn','masked=!masked;render()',masked?'eye-off':'eye')}</div><div class=big>${fmt(cash)}</div><div class=pair><div>↙ Thu tháng này<b>${fmt(income)}</b></div><div>↗ Chi cá nhân<b>${fmt(expense)}</b></div></div></section>`
 let history=`<section><div class=row><h2>Giao dịch ${page?'':'gần đây'}</h2>${btn(page?'Thêm':'Xem tất cả',page?'transaction()':'go(3)','','link')}</div>${logs.slice(0,page?undefined:3).map((l,i)=>`<div class=line><span class=badge>${icon(l.kind==='Chi'?'shopping-bag':'arrow-down-left')}</span><div><b>${esc(l.name)}</b><small>${l.date.split('-').reverse().join('/')} · ${l.kind}</small></div><button class="link ${l.kind==='Chi'?'':'green'}" onclick="detail(${i})">${l.kind==='Chuyển'?'↔ ':l.kind==='Chi'?'−':'+'}${fmt(l.value)} ›</button></div>`).join('')||'<p class=space>Chưa có giao dịch.</p>'}</section>`
 let family=page===3?familyPanel(fmt):""
 let shopping=`<section><div class=row><h2>Cần mua thêm</h2><span class=tag>${low.length} mặt hàng</span></div>${low.map(p=>`<div class=line>${art(p)}<div><b>${esc(p.name)}</b><small>Còn ${p.q} ${esc(p.unit)}</small></div>${btn('Mua',`receipt(${p.i})`,'plus')}</div>`).join('')||'<small>Chưa có mặt hàng sắp hết.</small>'}</section>`
 let inventory=`<section><div class=row><h2>Kho đồ · ${db.stock.filter(p=>Number(p.q)>0).length}</h2>${btn(page?'Thêm sản phẩm':'Xem kho',page?'edit()':'go(1)',page?'plus':'arrow-right','link')}</div>${page===1?`<div class="pair space">${btn('Đang có ('+db.stock.filter(p=>Number(p.q)>0).length+')','setStockHistory(false)','package',stockHistory?'':'primary')}${btn('Lịch sử ('+db.stock.filter(p=>Number(p.q)===0).length+')','setStockHistory(true)','history',stockHistory?'primary':'')}</div>${btn('Quét mã vạch','scanPanel()','scan-barcode','primary fill space')}<div class="pair space"><input placeholder="Tên hoặc mã vạch" oninput="filter=this.value;refreshGrid()"><select onchange="cat=this.value;refreshGrid()"><option value="">Tất cả danh mục</option>${options(db.cats)}</select></div>`:''}<div class=grid>${products()}</div></section>`
 $('main').innerHTML=`<div class="row top"><div><h1>${['Tổng quan','Kho đồ','','Tài chính','Cài đặt'][page]}</h1><small>${demo?'Đang dùng dữ liệu mẫu':'<span class="syncStatus">Kho cá nhân</span>'}</small></div>${btn('Nhập bill','receipt()','scan-line','primary')}</div>`+(page===3?financePage(family):page===4?settings():`<div class=layout><div class=stack>${page===1?inventory:hero+budgetPreview()+inventory}</div><div class=stack>${shopping+(page?'':history)}</div></div>`)
 paint()
 if(!demo)syncLabel(statusText||(state()?'Đã bật đồng bộ':'Chỉ lưu trên máy'))
}
function refreshGrid(){$('.grid').innerHTML=products();paint()}
function options(arr,v){return arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}


function settings(){return `<div class=layout>${syncControls()}<section class=stack><h2>Không gian dữ liệu</h2><p>${demo?'Bạn đang thử với dữ liệu mẫu. Chuyển sang kho cá nhân để bắt đầu với dữ liệu riêng.':'Nên xuất bản sao trước khi đổi máy hoặc xóa dữ liệu trình duyệt.'}</p>${btn(demo?'Dùng kho cá nhân':'Mở kho mẫu','switchMode()','repeat','primary')}${btn('Xuất dữ liệu JSON','backup()','download')}<small>Ảnh bill được đọc ngay trong trình duyệt. Bản 0.6 · OCR và AI phân loại trên máy, không dùng API trả phí.</small></section><section class=stack><h2>Quản lý</h2>${btn('Thành viên gia đình','members()','users')}${btn('Thêm danh mục','addCat()','folder-plus')}<p>${db.cats.map(esc).join(' · ')}</p>${btn('Khai báo tồn ban đầu','edit()','package')}</section></div>`}
function backup(){if(typeof window!=='undefined'&&window.webkit?.messageHandlers?.shunExport){window.webkit.messageHandlers.shunExport.postMessage(JSON.stringify(db));return}let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));a.download='ShunHome-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function addCat(){let s=prompt('Tên danh mục')?.trim();if(s&&!db.cats.includes(s)){db.cats.push(s);save()}}
function members(){modal('Thành viên gia đình',`<p>${db.members.map(esc).join(' · ')}</p><form class="stack space" onsubmit="event.preventDefault();addMember()"><input required id=person placeholder="Tên thành viên"><button class=primary>Thêm thành viên</button></form><small>Chỉ bạn quản lý. Thành viên không cần tài khoản.</small>`)}
function addMember(){let n=$('#person').value.trim();if(n&&!db.members.includes(n)){db.members.push(n);save()}else alert('Tên trống hoặc đã tồn tại')}
const number=(id,v=0,min=0)=>`<input type=number inputmode=numeric min=${min} max=999999999999 required id=${id} value="${v}">`
function edit(i){let p=db.stock[i]||{name:'',unit:'chai',min:1,q:0}
 modal('Thông tin sản phẩm',`<form class=stack onsubmit="event.preventDefault();putProduct(${i})"><label>Tên sản phẩm<input id=pn required value="${esc(p.name)}"></label>${productFields(i,p)}<div class=pair><label>Đơn vị<input id=pu required value="${esc(p.unit)}"></label><label>Danh mục<select id=pc>${options(db.cats,p.cat)}</select></label><label>Tồn kho${number('pq',p.q)}</label><label>Ngưỡng sắp hết${number('pm',p.min)}</label></div><label>Hạn sử dụng (tùy chọn)<input type=date id=exp value="${p.exp||''}"></label><small>Điều chỉnh tồn kho ở đây không tạo chi tiêu.</small><button class=primary>Lưu sản phẩm</button></form>`);$("#gtin").dataset.index=String(i);showPhoto()}
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
function putProduct(i){let name=$('#pn').value.trim(),unit=$('#pu').value.trim();if(!name||!unit||db.stock.some((p,j)=>i!==j&&norm(p.name)===norm(name)))return alert('Kiểm tra tên trùng hoặc ô bỏ trống')
 const barcode=$('#gtin').value.trim(),existing=findGTIN(barcode)
 if(barcode&&!validGTIN(barcode))return alert('Kiểm tra mã vạch trước khi lưu.')
 if(existing>=0&&existing!==i){suggestExistingCode();return alert(Number(db.stock[existing].q)===0?'Mã đã có trong Lịch sử. Chọn Dùng lại để giữ thông tin và ảnh sản phẩm.':'Mã này đã có trong kho của '+db.stock[existing].name)}
 if($('#photoNote').textContent.includes('Đang xử lý'))return alert('Vui lòng chờ xử lý ảnh.')
 const saved={name,unit,barcode,photo,credit,q:+$('#pq').value,min:+$('#pm').value,cat:$('#pc').value,exp:$('#exp').value}
 let stock=db.stock.slice();stock[i??stock.length]={...stock[i],...saved}
 if(photo&&new Blob([JSON.stringify({...db,stock})]).size>1650000)return alert('Kho sắp đầy. Hãy bỏ ảnh hoặc chọn ảnh nhỏ hơn để duy trì đồng bộ.')
 db.stock=stock;if(saved.q>0)stockHistory=false;save(saved.q===0?'Đã chuyển sản phẩm sang Lịch sử':'Đã lưu sản phẩm')}
let period=today().slice(0,7),fromDate=period+'-01',toDate=today()
const shortDate=d=>d.split('-').reverse().join('/')
function inPeriod(date){
 if(period==='range')return date>=fromDate&&date<=toDate
 return period==='all'||date.startsWith(period)
}
// Allocate whole dong cumulatively so that each person's item amounts add up to the stored share.
function itemShares(l,j){
 let n=l.debts.length+1,total=0
 const part=v=>Math.floor(v/n)+Number(v%n>j+1)
 return l.items.filter(p=>p.share).map(p=>{
  let before=part(total);total+=p.cost
  return {...p,portion:part(total)-before}
 })
}
function groups(){
 let map=new Map()
 db.logs.forEach((l,i)=>{
  if(!l.debts?.length||!inPeriod(l.date))return
  l.debts.forEach((d,j)=>{
   let g=map.get(d.name)
   if(!g){g={name:d.name,amount:0,left:0,bills:[]};map.set(d.name,g)}
   g.amount+=d.amount;g.left+=d.left
   g.bills.push({l,d,i,items:itemShares(l,j)})
  })
 })
 for(let g of map.values())g.bills.sort((a,b)=>a.l.date.localeCompare(b.l.date)||b.i-a.i)
 return [...map.values()].sort((a,b)=>Number(!a.left)-Number(!b.left))
}
function periodTitle(){
 return period==='all'?'Tất cả hóa đơn':period==='range'?shortDate(fromDate)+' – '+shortDate(toDate):'Tháng '+period.slice(5)+'/'+period.slice(0,4)
}
function familyPanel(fmt){
 let months=[...new Set([today().slice(0,7),...db.logs.filter(l=>l.debts?.length).map(l=>l.date.slice(0,7))])].sort().reverse()
 let list=groups()
 let choices=months.map(m=>[m,'Tháng '+m.slice(5)+'/'+m.slice(0,4)]).concat([['range','Chọn khoảng ngày'],['all','Tất cả hóa đơn']])
 return `<section class="family"><div class=row><h2>Chia bill gia đình</h2>${btn('Thành viên','members()','','link')}</div>
 <label class=space>Đợt chia bill<select onchange="period=this.value;render()">${choices.map(([v,title])=>`<option value="${esc(v)}" ${v===period?'selected':''}>${title}</option>`).join('')}</select></label>
 ${period==='range'?`<div class="pair space"><label>Từ ngày<input type=date value="${fromDate}" onchange="if(this.value)fromDate=this.value;render()"></label><label>Đến ngày<input type=date value="${toDate}" onchange="if(this.value)toDate=this.value;render()"></label></div>`:''}
 <div class="row subtotal"><b>Còn phải thu</b><b>${fmt(sum(list.map(g=>g.left)))}</b></div>
 ${list.map((g,k)=>{
  let names=[...new Set(g.bills.flatMap(b=>b.items.map(p=>p.name)))]
  return `<button class="person" onclick="personDetail(${k})"><span class=badge>${esc(g.name[0].toUpperCase())}</span><span class=grow><b>${esc(g.name)}</b><small>${g.bills.length} hóa đơn · ${esc(names.slice(0,2).join(', '))}${names.length>2?' +'+(names.length-2):''}</small>${g.left&&g.amount>g.left?`<small class=green>Đã thu ${fmt(g.amount-g.left)}</small>`:''}</span><b class="amount ${g.left?'':'green'}">${g.left?fmt(g.left):'Đã đủ'}</b>${icon('chevron-right')}</button>`
 }).join('')||`<small class=space>${period==='range'&&fromDate>toDate?'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.':'Chưa có hóa đơn chia chung trong đợt này.'}</small>`}
 </section>`
}
function personDetail(k){
 let g=groups()[k],fmt=n=>masked?'••••••':money(n)
 modal(esc(g.name)+' · '+g.bills.length+' hóa đơn',`
 <small>${periodTitle()}</small>
 <div class="subtotal space"><div class=row>Phần được chia <b>${fmt(g.amount)}</b></div>
 <div class="row green compact">Đã thu <b>${fmt(g.amount-g.left)}</b></div>
 <div class=row><b>Còn phải thu</b><b>${fmt(g.left)}</b></div></div>
 ${g.bills.map(({l,d,i,items})=>`<section class="space billCard">
 <div class=row><b>${esc(l.name)}</b><small>${shortDate(l.date)}</small></div>
 ${items.map(p=>`<div class="row compact"><div>${esc(p.name)} × ${p.q}<small>${fmt(p.cost)} · chia ${l.debts.length+1} người</small></div><b class=amount>${fmt(p.portion)}</b></div>`).join('')}
 <div class=row><small>Đã thu ${fmt(d.amount-d.left)}</small><b>${d.left?'Còn '+fmt(d.left):'Đã đủ'}</b></div>
 ${btn('Xem hóa đơn gốc',`detail(${i});dlg.insertAdjacentHTML('afterbegin',backLink(${k}))`,'receipt','link')}</section>`).join('')}
 ${g.left?`<form class=foot onsubmit="event.preventDefault();receiveGroup(${k},Number(document.getElementById('received').value))">
 ${walletField("repayWallet","Ví nhận tiền")}<label>Số tiền nhận lần này (đ)<input id=received required type=number min=1 max="${g.left}" value="${masked?'':g.left}" inputmode=numeric></label>
 <small class=compact>Nếu thu một phần, ưu tiên hóa đơn cũ nhất trong đợt.</small><button class="primary fill">Ghi nhận đã thu</button></form>`:'<b class=green>Đã thanh toán đủ trong đợt này.</b>'}`)
}
function backLink(k){return btn('‹ Quay lại bảng chia',`personDetail(${k})`,'','link')}
function receiveGroup(k,n){
 let g=groups()[k]
 if(!g||!Number.isSafeInteger(n)||n<1||n>g.left)return
 let rest=n,allocations=[]
 for(let {l,d} of g.bills){
  let take=Math.min(rest,d.left)
  if(!take)continue
  d.left-=take;rest-=take
  allocations.push({name:l.name,date:l.date,value:take})
 }
 db.logs.unshift({name:'Hoàn tiền · '+g.name,kind:'Hoàn tiền',wallet:Number($('#repayWallet')?.value)||0,value:n,date:today(),allocations})
 save('Đã ghi nhận tiền từ '+g.name)
}

function detail(i){let l=db.logs[i];modal(esc(l.name),`<p>${l.date} · ${money(l.value)}</p><small>${walletNote(l)}</small>${l.kind==='Chuyển'?'':`<div class="row space">${walletField('reassign','Ví giao dịch',l.wallet)}${btn('Lưu ví', 'moveRecord('+i+')')}</div>`}`+(l.allocations||[]).map(a=>`<div class="row space"><span>${esc(a.name)} · ${shortDate(a.date)}</span><b>${money(a.value)}</b></div>`).join('')+(l.items||[]).map(p=>`<div class=line><b>${esc(p.name)}</b><div>× ${p.q} ${p.stock?'· Nhập kho':''} ${p.share?'· Chia bill':''}</div>${money(p.cost)}</div>`).join('')+(l.debts||[]).map(d=>`<p class=space>${esc(d.name)} · ${money(d.amount)} · còn ${money(d.left)}</p>`).join('')+(l.discount?'<small>Đã phân bổ giảm giá '+money(l.discount)+' vào các dòng trên.</small>':'')+(l.personal!=null?'Chi cá nhân '+money(l.personal):''))}
const blank=()=>({name:'',cost:0,q:1,unit:'cái',cat:'Khác',share:false,stock:true})
function receipt(i){
 draft=[i==null?blank():{...blank(),name:db.stock[i].name,unit:db.stock[i].unit,cat:db.stock[i].cat}]
 modal('Kiểm tra hóa đơn',`<form id=bill onsubmit="event.preventDefault();confirmBill()">
 <div class=pair><label>Nơi mua<input id=shop required value="Siêu thị"></label><label>Ngày mua<input required type=date id=day value="${today()}"></label></div>
 ${walletField('purchaseWallet','Ví thanh toán')}
 <label class="space primary" style="display:block;padding:12px;border-radius:15px;text-align:center;cursor:pointer">Chụp / chọn ảnh hóa đơn<input hidden type=file accept="image/*" onchange="scan(this.files[0])"></label>
 <label class="flex"><input type=checkbox id=smart ${localStorage.shunSmart==='off'?'':'checked'} onchange="localStorage.shunSmart=this.checked?'on':'off'">AI gợi ý danh mục và đơn vị khi đọc bill</label>
 <small id=status>OCR tiếng Việt trên máy · Có thể nhập tay bên dưới.</small>
 <details class=space><summary>Văn bản OCR / dán nội dung</summary><textarea id=raw rows=5 placeholder="Nước giặt 185.000"></textarea>${btn('Đọc lại các dòng','parseText()')}</details>
 <div class=row><b>Sản phẩm</b>${btn('Bill mẫu','sample()','receipt','link')}</div>
 <div id=items></div>${btn('Thêm dòng','draft.push(blank());rows()','plus','fill')}
 <div class="pair space"><label>Giảm giá toàn bill<input id=discount value="0" type=number min=0 oninput="totals()"></label><label>Tổng in trên bill<input id=expected type=number min=0 oninput="totals()"></label></div>
 <small>Nhập thành tiền từng dòng trước giảm giá toàn bill. Khoản giảm được chia theo giá trị từng dòng. Nếu giá đã giảm, để 0.</small>
 <div id=split><b>Chia đều với</b><div id=people class="flex wrap"></div>${btn('Thêm người','newPerson()','user-plus','link')}</div>
 <div class=foot><div id=summary></div><button id=submitBill class="primary fill">Xác nhận và lưu</button></div></form>`)
 people();rows()
}
function people(){ $('#people').innerHTML=db.members.map((n,i)=>`<label><input type=checkbox checked ${i?'':'disabled'} onchange="totals()" value=${i}> ${esc(n)}</label>`).join('')}
function newPerson(){let n=prompt('Tên thành viên')?.trim();if(n&&!db.members.includes(n)){db.members.push(n);localStorage.setItem(key(),JSON.stringify(db));noteWrite();people();totals()}}
function sample(){$('#discount').value=0;draft=['Nước giặt','Dầu gội','Khăn giấy','Cơm trưa'].map((name,i)=>({...blank(),name,unit:['túi','chai','hộp','phần'][i],cost:[185000,125000,35000,45000][i],cat:db.cats[[1,2,1,3][i]],share:i%2===0,stock:i!==3}));$('#expected').value=390000;rows()}
function rows(){
 $('#items').innerHTML=draft.map((p,i)=>`<div class=item>${p.hint?`<small>${esc(p.hint)}</small>`:''}${p.suggest?btn('Chọn '+esc(p.suggest),`useSuggestion(${i})`,'wand','link'):''}<div class=flex><input required aria-label="Tên sản phẩm" placeholder="Tên sản phẩm" value="${esc(p.name)}" oninput="draft[${i}].name=this.value" onchange="match(${i})">${btn('Xóa',`draft.splice(${i},1);rows()`,'x','link')}</div><div class=pair oninput="readRow(${i})"><label>Số lượng${number('q'+i,p.q,1)}</label><label>Thành tiền (đ)${number('v'+i,p.cost||'')}</label><label>Đơn vị<input id=u${i} required value="${esc(p.unit)}"></label><label>Danh mục<select id=c${i}>${options(db.cats,p.cat)}</select></label></div><div class="flex wrap"><label><input type=checkbox ${p.stock?'checked':''} onchange="draft[${i}].stock=this.checked"> Nhập kho</label><label><input type=checkbox ${p.share?'checked':''} onchange="draft[${i}].share=this.checked;totals()"> Chia bill</label></div></div>`).join('');paint();totals()
}
function match(i){let p=db.stock.find(x=>norm(x.name)===norm(draft[i].name));if(p){$('#u'+i).value=p.unit;$('#c'+i).value=p.cat;readRow(i)}}
function readRow(i){Object.assign(draft[i],{q:+$('#q'+i).value,cost:+$('#v'+i).value,unit:$('#u'+i).value,cat:$('#c'+i).value});totals()}
function calc(items,names){
 let value=sum(items.map(p=>p.cost)),shared=sum(items.filter(p=>p.share).map(p=>p.cost)),each=Math.floor(shared/names.length),debts=names.slice(1).map((name,i)=>{let amount=each+Number(i+1<shared%names.length);return {name,amount,left:amount}}),due=sum(debts.map(d=>d.left))
 return {value,shared,personal:value-due,debts:shared?debts:[],due}
}
function totals(){
 let names=Array.from(document.querySelectorAll('#people input:checked'),e=>db.members[e.value]),discount=+$('#discount').value||0,r=calc(discounted(draft,discount),names),e=$('#expected').value
 $('#split').hidden=!r.shared
 let error=discount<0||discount>sum(draft.map(p=>p.cost))?'Kiểm tra lại mức giảm giá.':e&&+e!==r.value?'Lệch '+money(Math.abs(+e-r.value))+'. Kiểm tra giá và số lượng.':r.shared&&names.length<2?'Chọn thêm thành viên để chia bill.':!r.value?'Nhập thành tiền để lưu.':''
 $('#summary').innerHTML=`<div class="row compact"><b>Tổng ${money(r.value)}</b><span>Chi chung ${money(r.shared)}</span></div><small>Chi cá nhân ${money(r.personal)} · Cần thu ${money(r.due)}</small><small class=orange>${error}</small>`
 $('#submitBill').disabled=!!error;return r
}
function confirmBill(){
 let r=totals();if($('#submitBill').disabled)return
 let stock=structuredClone(db.stock)
 for(let p of draft){
 if(!p.name.trim()||!p.unit.trim())return alert('Điền đủ tên và đơn vị')
 if(!p.stock)continue
 let old=stock.find(x=>norm(x.name)===norm(p.name))
 if(old&&norm(old.unit)!==norm(p.unit))return alert('Đơn vị của '+p.name+' đang là '+old.unit+'. Kiểm tra lại.')
 if(old)old.q+=p.q;else stock.push({name:p.name,q:p.q,unit:p.unit,cat:p.cat,min:1})
 }
 let log={name:$('#shop').value,date:$('#day').value,kind:'Chi',wallet:Number($('#purchaseWallet').value)||0,items:discounted(draft,+$('#discount').value||0).map(({hint,suggest,...p})=>p),discount:+$('#discount').value||0,...r}
 if(db.logs.some(l=>l.date===log.date&&l.name===log.name&&l.value===r.value)&&!confirm('Có giao dịch cùng ngày, nơi mua và số tiền. Vẫn lưu?'))return
 if(log.shared&&!inPeriod(log.date))period=log.date.slice(0,7)
 financeMonth=log.date.slice(0,7);walletChoice="";db.stock=stock;db.logs.unshift(log);page=3;save('Đã lưu hóa đơn và cập nhật kho')
}


let scanId=0
async function scan(file){
 if(!file)return
 let msg=$('#status'),worker,seq=++scanId
 try{
 msg.textContent='Đang mở OCR…'
 let url=new URL('.',location.href).href
 worker=await Tesseract.createWorker('vie',1,{workerPath:url+'worker.min.js',langPath:url.slice(0,-1),corePath:url+'tesseract-core-lstm.wasm.js',logger:m=>{if(seq===scanId)msg.textContent='Đang đọc ảnh · '+Math.round(m.progress*100)+'%'}})
 let input=file
 try{
  const img=await createImageBitmap(file)
  const ratio=Math.min(2,Math.max(1,1400/img.width),3500/Math.max(img.width,img.height))
  const c=document.createElement('canvas');c.width=img.width*ratio;c.height=img.height*ratio
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
  ctx.filter='grayscale(100%) contrast(1.18)';ctx.drawImage(img,0,0,c.width,c.height);img.close();input=c
 }catch{}
 let result=await worker.recognize(input)
 if(seq!==scanId)return
 if($('#status')!==msg||!dlg.open)return
 $('#raw').value=result.data.text;parseText()
 }catch{if(seq===scanId)msg.textContent='Chưa đọc được ảnh. Hãy thử JPG/PNG hoặc nhập thủ công.'}
 finally{worker?.terminate()}
}
load();render();startSync()

