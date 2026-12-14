const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').replace(/[^a-z0-9]+/g,' ').trim()
const examples=[
 ['Nhà bếp','chai','dầu ăn|dầu thực vật|nước mắm|nước tương|dầu olive|tương ớt|dầu ăn simply'],
 ['Nhà bếp','gói','mì gói|mì hảo hảo|bột ngọt|đường trắng|muối i ốt|hạt nêm'],
 ['Gia dụng','túi','nước giặt|bột giặt|nước xả vải|omo matic|nước giặt omo|downy|comfort'],
 ['Gia dụng','chai','nước lau sàn|nước rửa chén|sunlight chanh|tẩy bồn cầu|xịt kính'],
 ['Gia dụng','hộp','khăn giấy|giấy ăn|giấy rút'],
 ['Cá nhân','chai','dầu gội|clear bạc hà|clear bh|sữa tắm|dầu xả|sữa rửa mặt|nước súc miệng'],
 ['Cá nhân','tuýp','kem đánh răng|kem chống nắng|kem dưỡng da']
].flatMap(([cat,unit,s])=>s.split('|').map(name=>({cat,unit,name})))
// Local nearest-neighbour classifier. Fit inverse document frequencies on this user's catalog.
function classifier(db){
 const previous=db.logs.flatMap(l=>l.items||[])
 const index=new Map()
 for(let p of [...db.stock,...previous]){
  for(let k of [p.name,p.sourceName].filter(Boolean)){
   if(!index.has(fold(k)))index.set(fold(k),{...p,label:k})
  }
 }
 const corpus=[...index.values(),...examples],df=new Map()
 function features(s){
  const f=new Set()
  for(let word of fold(s).split(' ').filter(w=>w.length>1&&!/\d/.test(w))){
   f.add('='+word)
   let v='^'+word+'$'
   for(let i=0;i+3<=v.length;i++)f.add(v.slice(i,i+3))
  }
  return [...f]
 }
 const docs=corpus.map(p=>features(p.label||p.name))
 for(let doc of docs)for(let t of doc)df.set(t,(df.get(t)||0)+1)
 const weight=t=>(1+Math.log((1+docs.length)/(1+(df.get(t)||0))))**2
 const length=f=>Math.sqrt(f.reduce((a,t)=>a+weight(t),0))
 return (name,smart)=>{
  let p=index.get(fold(name))
  if(p){
   let last=previous.find(x=>fold(x.name)===fold(p.name))
   let exact=norm(name)===norm(p.label)
   return {name:exact?p.name:name,unit:p.unit,cat:p.cat,share:!!last?.share,stock:last?.stock??true,hint:exact?'Đã nhận diện từ kho hoặc lịch sử':'Tên gần giống trong kho',suggest:exact?'':p.name}
  }
  if(!smart)return {}
  let f=features(name),hits=docs.map((doc,i)=>({p:corpus[i],score:doc.reduce((a,t)=>a+(f.includes(t)?weight(t):0),0)/(length(doc)*length(f)||1)})).sort((a,b)=>b.score-a.score)
  let best=hits[0]
  if(!best||best.score<0.48)return {hint:'Chưa rõ loại hàng · Kiểm tra lại'}
  return {cat:best.p.cat,unit:best.p.unit,hint:'AI gợi ý · Kiểm tra danh mục và đơn vị',suggest:best.p.label&&best.score>.72?best.p.name:''}
 }
}
function parseBill(text){
 let out={items:[],discount:0,expected:null,warning:[],shop:'',date:''},pending='',ended=false
 const amount=s=>Number(s.replace(/\D/g,''))
 for(let raw of text.split(/\r?\n/)){
  let s=raw.trim().replace(/\s+/g,' ').replace(/\s*(?:vnd|vnđ|đ|₫)$/i,'').trim()
  if(!s)continue
  let t=fold(s)
  let date=s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d)\b/)
  if(date&&!out.date){
   let iso=[date[3],date[2].padStart(2,'0'),date[1].padStart(2,'0')].join('-')
   if(!isNaN(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso))out.date=iso
   continue
  }
  if(!out.items.length&&/^(sieu thi |winmart|coopmart|co opmart|bach hoa xanh|go |lotte mart|aeon|big c)/.test(t)&&!/\d{4}/.test(s)){out.shop=s;continue}
  let tail=s.match(/(?:^|[\s:=\-])(\d{1,3}(?:[., ]\d{3})+|\d+)\s*$/)
  if(/^(tong tien phai tra|tong thanh toan|tong tien thanh toan|tong cong|tong tt|can thanh toan|phai tra|khach can tra|thanh toan|tong tien|tong \d|total)/.test(t)&&!/^tong (tien hang|so |sl )/.test(t)){
   if(tail)out.expected=amount(tail[1])
   ended=true;pending='';continue
  }
  if(/^(giam gia|tong giam|chiet khau|khuyen mai|voucher|km |discount)/.test(t)||/^[-−]\s*\d/.test(s)){
   if(tail&&!s.includes('%')){
    if(t.startsWith('tong giam'))out.discount=amount(tail[1]);else out.discount+=amount(tail[1])
   }else out.warning.push('Kiểm tra khuyến mãi')
   pending='';continue
  }
  if(ended||/^(tam tinh|tong |thue|vat|mst|dia chi|hotline|dien thoai|tel |ma |ten hang|ten san pham|stt|so luong|sl |don gia|thanh tien|hoa don|hd |thu ngan|quay|ngay|khach |tien |cam on|cash|so hd|dvt|barcode)/.test(t)){pending='';continue}
  s=s.replace(/^(?:\d{1,3}[.)] |\d{8,14} )/,'')
  if(/^\d{8,14}$/.test(s))continue
  let m=s.match(/^(?:(.*?)\s+)?(\d{1,4})\s*[xX×*]\s*([\d.,]+)(?:\s*=?\s+([\d.,]+))?$/)
  let q=1,cost,name
  if(m){
   name=m[1]||pending;q=+m[2];cost=m[4]?amount(m[4]):q*amount(m[3])
   if(cost!==q*amount(m[3]))out.warning.push('Kiểm tra đơn giá và số lượng')
  }else{
   m=s.match(/^(?:(.*?)\s+)?(\d{1,3})\s+(\d[\d.,]{3,})\s+(\d[\d.,]{3,})$/)
   if(m){
    name=m[1]||pending;q=+m[2];cost=amount(m[4])
    if(cost!==q*amount(m[3]))out.warning.push('Kiểm tra đơn giá và số lượng')
   }else{
    m=s.match(/^(?:(.*?)\s+)?(\d{1,3}(?:[., ]\d{3})+|\d{4,9}|0)$/)
    if(!m){if(/\p{L}/u.test(s)){if(pending)out.warning.push('Có dòng chưa ghép được giá');pending=s}continue}
    name=m[1]||pending;cost=amount(m[2])
   }
  }
  pending=''
  if(!name||!/\p{L}/u.test(name)||!Number.isSafeInteger(cost)||!q){out.warning.push('Có dòng thiếu tên hoặc số lượng');continue}
  if(/(?:^|\s)\d+[.,]\d{1,3}\s*(?:kg|x)?\s+\d[\d.,]+$/i.test(name))out.warning.push('Kiểm tra hàng cân ký')
  out.items.push({name,q,cost})
 }
 if(pending)out.warning.push('Có dòng chưa ghép được giá')
 return out
}
// Allocate receipt-level discounts in dong without rounding drift.
function discounted(items,discount){
 let total=sum(items.map(p=>p.cost))
 if(!discount||!total||discount>total)return items
 let acc=0,prev=0
 return items.map(p=>{
  acc+=p.cost
  let next=Math.round(acc/total*discount),cut=next-prev
  prev=next
  return {...p,cost:p.cost-cut,discount:cut}
 })
}
function useSuggestion(i){
 const p=draft[i]
 p.name=p.suggest;p.suggest='';p.hint='Đã chọn tên trong kho';rows()
}
function parseText(){
 const b=parseBill($('#raw').value)
 if(!b.items.length){$('#status').textContent='Chưa tìm được dòng sản phẩm. Hãy kiểm tra văn bản hoặc nhập tay.';$('details').open=true;return}
 if(draft.some(p=>p.name)&&!confirm('Thay các dòng đang nhập bằng kết quả OCR?'))return
 const predict=classifier(db),smart=$('#smart').checked
 draft=b.items.map(p=>({...blank(),...p,sourceName:p.name,...predict(p.name,smart)}))
 if(b.shop)$('#shop').value=b.shop
 if(b.date)$('#day').value=b.date
 $('#expected').value=b.expected??''
 let total=sum(draft.map(p=>p.cost))
 $('#discount').value=b.discount&&total-b.discount===b.expected?b.discount:0
 if(b.discount&&+$('#discount').value!==b.discount)b.warning.push('Kiểm tra giảm giá '+money(b.discount)+' trước khi áp dụng')
 if(b.expected===null)b.warning.push('Chưa đọc được tổng bill')
 $('#status').textContent=[draft.length+' dòng · Kiểm tra trước khi lưu',...new Set(b.warning)].join('. ')
 $('details').open=false;rows()
}
