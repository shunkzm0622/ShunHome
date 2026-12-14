let photo='',credit='',results=[],scannerFeed,frameTimer,scannerId=0,photoId=0
function validGTIN(s){
 if(!/^(?:\d{8}|\d{12,14})$/.test(s)||/^0+$/.test(s))return false
 return [...s].reverse().reduce((n,v,i)=>n+Number(v)*(i%2?3:1),0)%10===0
}
function findGTIN(code){
 return code?db.stock.findIndex(p=>p.barcode&&p.barcode.padStart(14,'0')===code.padStart(14,'0')):-1
}
function productFields(i,p){
 photoId++;photo=p.photo||'';credit=p.credit||'';results=[]
 return '<div><div class="flex"><div id="photoBox"></div><div class="grow"><div class="flex wrap">'+
 btn('Chụp ảnh',"document.getElementById('snapPhoto').click()",'camera')+btn('Chọn ảnh',"document.getElementById('pickPhoto').click()",'image')+btn('Bỏ ảnh',"setPhoto('','')",'x','link')+
 '</div><small id="photoNote"></small></div></div><input type=file hidden accept="image/*" id=snapPhoto capture=environment onchange="readPhoto(this.files[0]);this.value=null"><input type=file hidden accept="image/*" id=pickPhoto onchange="readPhoto(this.files[0]);this.value=null"></div>'+
 '<div><label>Mã vạch (tùy chọn)<input id=gtin inputmode=numeric onchange="suggestExistingCode()" maxlength=14 placeholder="EAN hoặc UPC" value="'+esc(p.barcode||'')+'"></label><div class="flex wrap compact">'+btn('Quét mã','scanPanel(true)','scan-barcode')+btn('Tìm theo mã','lookup(true)','search')+btn('Tìm theo tên','lookup(false)','image')+'</div><small>Tra trực tuyến gửi riêng mã hoặc tên tới Open Food Facts. Ảnh có thể chưa có với đồ gia dụng.</small><div id=matches></div></div>'
}
function suggestExistingCode(){
 const field=$('#gtin'),box=$('#matches')
 if(!field||!box)return false
 const code=field.value.trim(),i=validGTIN(code)?findGTIN(code):-1
 if(i<0||String(i)===field.dataset.index){
  if(box.dataset.savedMatch==='1'){box.innerHTML='';delete box.dataset.savedMatch}
  return false
 }
 const p=db.stock[i],history=Number(p.q)===0
 box.dataset.savedMatch='1';box.dataset.token='local'
 box.innerHTML='<div class="flex space">'+art(p)+'<div><b>'+esc(p.name)+'</b><small>'+(history?'Đã có trong Lịch sử · Hết tồn kho':'Đã có trong kho · Còn '+p.q+' '+esc(p.unit))+'</small></div></div>'+btn(history?'Dùng lại sản phẩm':'Mở sản phẩm',history?'reviveProduct('+i+')':'edit('+i+')',history?'rotate-ccw':'package','primary')
 paint();return true
}
function showPhoto(){
 $('#photoBox').innerHTML=photo?'<img class="pic" alt="Ảnh sản phẩm" src="'+esc(photo)+'">':icon('image')
 $('#photoNote').innerHTML=credit?'<a href="https://world.openfoodfacts.org/product/'+encodeURIComponent(credit)+'" target="_blank" rel="noreferrer">Open Food Facts · CC BY-SA</a>':'Ảnh thu nhỏ được lưu cùng kho.'
 paint()
}
function setPhoto(data,source){photoId++;photo=data;credit=source;showPhoto()}
async function readPhoto(file){
 if(!file)return
 const task=++photoId, src=URL.createObjectURL(file),im=new Image(),note=$('#photoNote')
 note.textContent='Đang xử lý ảnh…'
 try{
 im.src=src;await im.decode()
 if(task!==photoId||!note.isConnected)return
 for(let size of [260,200,160,120,88]){
 const scale=Math.min(1,size/Math.max(im.width,im.height)),c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale))
 let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height)
 let data=c.toDataURL('image/jpeg',0.76)
 if(data.length<14500){setPhoto(data,'');return}
 }
 throw Error()
 }catch{note.textContent='Không đọc được ảnh. Hãy thử JPG hoặc PNG.'}finally{URL.revokeObjectURL(src)}
}
async function lookup(byCode){
 const box=$('#matches'),q=$(byCode?'#gtin':'#pn').value.trim()
 if(byCode&&suggestExistingCode())return
 if(byCode?!validGTIN(q):q.length<2){box.textContent=byCode?'Kiểm tra lại mã EAN hoặc UPC.':'Nhập tên sản phẩm trước.';return}
 box.textContent='Đang tìm ảnh…'
 const token=String(++photoId);box.dataset.token=token
 try{
 let res=await fetch('/api/products?q='+encodeURIComponent(q),{signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 let list=await res.json()
 if(!box.isConnected||box.dataset.token!==token)return
 results=list
 box.innerHTML=list.length?'<small>Chọn ảnh phù hợp · Open Food Facts · CC BY-SA</small><div class="pair">'+list.map((x,i)=>'<button type=button class=choice onclick="chooseImage('+i+')"><img class=pic referrerpolicy=no-referrer src="'+esc(x.url)+'" alt="">'+esc(x.title||x.code)+'</button>').join('')+'</div>':'Không tìm thấy ảnh. Bạn có thể tự chụp hoặc chọn ảnh.'
 }catch{box.textContent='Chưa kết nối được nguồn ảnh. Hãy thử lại hoặc chọn ảnh từ máy.'}
}
function chooseImage(i){
 const r=results[i];setPhoto(r.url,r.code)
 if(!$('#pn').value.trim())$('#pn').value=r.title
 $('#matches').innerHTML=''
}
function stopScan(){
 scannerId++;clearInterval(frameTimer);scannerFeed?.getTracks().forEach(t=>t.stop());scannerFeed=null
}
function closeScanner(){stopScan();$('#reader').close()}
function scanPanel(link=false){
 const reader=$('#reader');reader.dataset.link=link?'1':'0'
 reader.innerHTML='<div class="row top"><h2>Quét mã vạch</h2>'+btn('Đóng','closeScanner()','x','link')+'</div><video id=cam playsinline muted hidden></video><p id=scanMessage role=status>Đặt mã vạch nằm ngang, đủ sáng và rõ hai đầu mã.</p><div class="pair space">'+btn('Bật camera','cameraStart()','camera')+btn('Ảnh mã vạch',"document.getElementById('scanFile').click()",'image')+'</div><input hidden type=file accept="image/*" id=scanFile onchange="readCodeFile(this.files[0]);this.value=null"><form class=stack onsubmit="event.preventDefault();foundCode(this.querySelector(&quot;input&quot;).value)"><label>Hoặc nhập mã<input id=manualCode required inputmode=numeric maxlength=14 placeholder="8, 12, 13 hoặc 14 chữ số"></label><button class=primary>'+(link?'Gắn mã sản phẩm':'Tra trong kho')+'</button></form>'
 reader.onclose=stopScan;reader.showModal();paint()
}
function foundCode(s){
 let code=s.trim(),message=$('#scanMessage'),i=findGTIN(code)
 if(!validGTIN(code)){message.textContent='Mã không hợp lệ. Vui lòng kiểm tra số in dưới mã vạch.';return}
 stopScan();$('#cam').hidden=true;$('#manualCode').value=code
 if($('#reader').dataset.link==='1'){
  $('#gtin').value=code;closeScanner();suggestExistingCode();return
 }
 closeScanner()
 if(i<0){edit();$('#gtin').value=code;$('#matches').textContent='Chưa có trong kho. Nhập thông tin hoặc chọn Tìm theo mã.';return}
 const p=db.stock[i]
 modal(Number(p.q)===0?'Tìm thấy trong Lịch sử':'Đã có trong kho','<div class="stack"><div class="flex">'+art(p)+'<div><h2>'+esc(p.name)+'</h2><small>'+code+'</small>Còn '+p.q+' '+esc(p.unit)+'</div></div>'+(Number(p.q)===0?btn('Dùng lại sản phẩm','reviveProduct('+i+')','rotate-ccw','primary'):btn('Nhập bill mua thêm','receipt('+i+')','receipt','primary'))+btn('Sửa sản phẩm','edit('+i+')','pencil')+'</div>')
}
function decodePixels(gray,w,h,hard){
 const z=ZXing,types=z.BarcodeFormat,hints=new Map([[z.DecodeHintType.POSSIBLE_FORMATS,[types.EAN_13,types.EAN_8,types.UPC_A,types.ITF]]])
 if(hard)hints.set(z.DecodeHintType.TRY_HARDER,true)
 const bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(gray,w,h)))
 return new z.MultiFormatReader().decode(bitmap,hints).getText()
}
function scanFrame(img,hard=false){
 const w=img.videoWidth||img.naturalWidth,h=img.videoHeight||img.naturalHeight
 if(!w||!h)return
 const c=document.createElement('canvas'),r=Math.min(1,(hard?1600:960)/Math.max(w,h))
 c.width=Math.round(w*r);c.height=Math.round(h*r)
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height)
 const data=ctx.getImageData(0,0,c.width,c.height).data,y=new Uint8ClampedArray(data.length/4)
 for(let i=0;i<y.length;i++)y[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])>>2
 return decodePixels(y,c.width,c.height,hard)
}
async function cameraStart(){
 stopScan();let id=scannerId,vid=$('#cam'),msg=$('#scanMessage')
 try{
 const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280}}})
 if(id!==scannerId){stream.getTracks().forEach(t=>t.stop());return}
 scannerFeed=stream;vid.hidden=false;vid.srcObject=stream;await vid.play()
 if(id!==scannerId)return
 msg.textContent='Giữ mã ngang giữa khung hình.'
 frameTimer=setInterval(()=>{try{let code=scanFrame(vid);if(validGTIN(code||''))foundCode(code)}catch{}},300)
 }catch{if(id===scannerId){stopScan();vid.hidden=true;msg.textContent='Không mở được camera. Hãy chọn ảnh mã vạch hoặc nhập số.'}}
}
async function readCodeFile(file){
 if(!file)return
 stopScan();$('#cam').hidden=true;let id=scannerId,src=URL.createObjectURL(file)
 try{const img=new Image();img.src=src;await img.decode();if(id===scannerId)foundCode(scanFrame(img,true))}
 catch{if(id===scannerId)$('#scanMessage').textContent='Chưa đọc được mã. Thử ảnh rõ hơn hoặc nhập số.'}
 finally{URL.revokeObjectURL(src)}
}
if(typeof window!=='undefined')window.addEventListener('pagehide',stopScan)
