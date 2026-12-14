// Loaded from the local application bundle. No remote account or cloud writes.
const localStore={
 getItem(k){
  const v=window.prompt('shun.read.'+k,'')
  if(v==null)throw Error('Local storage unavailable')
  return v||null
 },
 setItem(k,v){
  if(window.prompt('shun.write.'+k,String(v))!=='ok')throw Error('Cannot save')
 },
 get mode(){return 'real'},
 get shunSmart(){return this.getItem('smart')||'on'},
 set shunSmart(v){this.setItem('smart',v)}
}
const statusText='Trên iPhone · Không đồng bộ'
function state(){return null}
function syncLabel(s){document.querySelectorAll('.syncStatus').forEach(e=>e.textContent=s)}
function noteWrite(){}
function startSync(){}
function syncNow(){}
function syncControls(){
 return '<section class=stack><h2>Kho trên iPhone</h2><p>Dùng ngay, không cần đăng nhập. Kho này tách biệt với kho Web. Hãy xuất dữ liệu trước khi gỡ ứng dụng.</p><small>Để xem kho đã đồng bộ trước đây, chọn menu ••• rồi mở Kho Web. Chỉ kho Web yêu cầu đăng nhập.</small></section>'
}
let ocrURL
async function embeddedOCR(logger){
 if(!ocrURL)ocrURL=URL.createObjectURL(new Blob([localOCRSource],{type:'text/javascript'}))
 const data=Uint8Array.from(atob(localOCRData),c=>c.charCodeAt(0))
 return Tesseract.createWorker([{code:'vie',data}],1,{workerPath:ocrURL,workerBlobURL:false,cacheMethod:'none',logger})
}
async function catalog(q){
 const fields='product_name,product_name_vi,image_front_small_url,image_small_url,code,quantity'
 const path=/^\d{8,14}$/.test(q)?'/api/v2/product/'+q+'?product_type=all&fields='+fields:'/cgi/search.pl?search_simple=1&action=process&json=1&page_size=10&fields='+fields+'&search_terms='+encodeURIComponent(q)
 const response=await fetch('https://world.openfoodfacts.org'+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(11000)})
 if(response.status===404)return []
 if(!response.ok)throw Error()
 const b=await response.json()
 return (b.product?[b.product]:b.products||[]).map(p=>({title:[p.product_name_vi||p.product_name,p.quantity].filter(Boolean).join(' '),code:String(p.code||''),url:p.image_front_small_url||p.image_small_url||''})).filter(p=>/^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+$/.test(p.url)&&/^\d{8,14}$/.test(p.code)).slice(0,6)
}
