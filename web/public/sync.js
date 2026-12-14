const syncKey='shun-sync2', personalKey='shun-real1'
let busy=false, conflict=null, statusText=''
function state(){return JSON.parse(localStorage.getItem(syncKey)||'null')}
function setState(s){localStorage.setItem(syncKey,JSON.stringify(s))}
function syncLabel(s){
 statusText=s
 document.querySelectorAll('.syncStatus').forEach(e=>e.textContent=s)
}
function noteWrite(){
 if(demo||!state())return
 setState({...state(),dirty:true});syncLabel('Đang chờ đồng bộ')
 queueMicrotask(()=>syncNow())
}
function summaryOf(v){return v.stock.length+' sản phẩm · '+v.logs.length+' giao dịch'}
function syncControls(){
 if(demo)return ''
 return '<section class=stack><h2>Đồng bộ thiết bị</h2><small class=syncStatus>'+esc(statusText||(state()?'Đã bật trên máy này':'Chỉ lưu trên máy'))+'</small><p>'+(state()?'Mở cùng tài khoản ChatGPT trên thiết bị khác và bật đồng bộ tại đó.':'Khi bật, kho cá nhân, giao dịch và công nợ được lưu trực tuyến theo tài khoản ChatGPT. Ảnh bill và dữ liệu mẫu không được gửi.')+'</p>'+btn(conflict?'Kiểm tra hai bản':state()?'Đồng bộ ngay':'Bật đồng bộ',conflict?'resolvePanel()':'syncNow(true)','cloud','primary')+(state()?btn('Tắt trên máy này','disableSync()'):'' )+(lastReserve()?btn('Tải bản dự phòng gần nhất','downloadReserve()','download'):'')+'</section>'
}
function disableSync(){
 if(busy)return alert('Đang kết nối, vui lòng thử lại.')
 if(!confirm('Ngừng đồng bộ trên thiết bị này? Cả bản trên máy và bản trực tuyến được giữ lại.'))return
 localStorage.removeItem(syncKey);conflict=null;statusText='';render()
}
function resolvePanel(){
 if(!conflict||demo)return
 modal('Hai phiên bản khác nhau','<p>Các thay đổi chưa được gộp. Chọn bản muốn tiếp tục sử dụng. Bản còn lại sẽ được lưu dự phòng trên máy này.</p><div class="stack space"><b>Máy này · '+summaryOf(db)+'</b><b>Trực tuyến · '+summaryOf(conflict.data)+'</b>'+btn('Dùng bản trực tuyến','chooseCloud()','cloud')+btn('Thay bản trực tuyến bằng bản máy này','chooseLocal()','upload')+btn('Tải bản máy này','backup()','download')+'</div>')
}
function reserve(data){
 localStorage.setItem('shun-reserve-'+Date.now(),JSON.stringify(data))
}
function chooseCloud(){
 if(!conflict||!confirm('Thay dữ liệu máy này bằng bản trực tuyến?'))return
 reserve(db);let v=conflict;conflict=null;dlg.close();acceptCloud(v);syncNow()
}
function chooseLocal(){
 if(!conflict||!confirm('Thay toàn bộ bản trực tuyến bằng dữ liệu máy này?'))return
 reserve(conflict.data);setState({rev:conflict.rev,dirty:true});conflict=null;dlg.close();syncNow(true)
}
function acceptCloud(remote){
 localStorage.setItem(personalKey,JSON.stringify(remote.data))
 setState({rev:remote.rev,dirty:false});load();syncLabel('Đã đồng bộ · Bản '+remote.rev);render()
}
async function exchange(data){
 const res=await fetch('/api/sync',{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-Shun':'sync'},body:data?JSON.stringify(data):undefined,cache:'no-store',signal:AbortSignal.timeout(18000)})
 if(res.status===409)return {retry:true}
 if(!res.ok)throw Error(String(res.status))
 let r=await res.json()
 if(!Number.isSafeInteger(r.rev))throw Error('invalid')
 return r
}
async function syncNow(manual=false){
 if(demo||busy||(!manual&&!state()))return
 if(conflict){if(manual)resolvePanel();return}
 if(!state())setState({rev:0,dirty:!!localStorage.getItem(personalKey)})
 busy=true;syncLabel('Đang đồng bộ…')
 let retry=false
 try{
  let remote=await exchange()
  if(demo||!state())return
  let s=state(), raw=localStorage.getItem(personalKey),local=raw?JSON.parse(raw):db
  if(remote.rev<s.rev)throw Error('stale')
  if(remote.rev>s.rev){
   if(dlg.open){syncLabel('Chờ đóng cửa sổ để đồng bộ');return}
   if(s.dirty&&raw!==JSON.stringify(remote.data)){
    conflict=remote;syncLabel('Có hai bản khác nhau · Mở Cài đặt');render();if(manual)resolvePanel();return
   }
   acceptCloud(remote);return
  }
  if(s.dirty||!remote.rev){
   const result=await exchange({rev:s.rev,data:local})
   if(result.retry){retry=true;return}
   if(!state())return
   retry=raw!==localStorage.getItem(personalKey)
   if(state().rev<=result.rev)setState({rev:result.rev,dirty:retry})
   remote=result
  }
  syncLabel('Đã đồng bộ · Bản '+remote.rev)
  if(!demo&&!dlg.open&&manual)render()
 }catch(e){
  syncLabel(e.message==='413'?'Dữ liệu quá lớn, hãy xuất bản sao':e.message==='401'?'Hãy đăng nhập lại':'Chưa đồng bộ · Giữ dữ liệu trên máy và thử lại sau')
  if(!demo&&manual&&!dlg.open)render()
 }finally{busy=false;if(retry)setTimeout(()=>syncNow(manual),500)}
}
function startSync(){
 window.addEventListener('storage',event=>{
  if(event.key!==personalKey||demo)return
  if(dlg.open){dlg.close();alert('Kho vừa thay đổi ở tab khác. Vui lòng kiểm tra lại trước khi nhập.')}
  load();render()
 })
 window.addEventListener('online',()=>syncNow())
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncNow()})
 setInterval(()=>{if(!document.hidden&&!dlg.open)syncNow()},20000)
 syncNow()
}

function lastReserve(){
 return Object.keys(localStorage).filter(k=>k.startsWith('shun-reserve-')).sort().pop()
}
function downloadReserve(){
 let key=lastReserve()
 if(!key)return
 let a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([localStorage.getItem(key)],{type:'application/json'}))
 a.download=key+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
