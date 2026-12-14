import {getChatGPTUser} from '../../chatgpt-auth'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 if(!await getChatGPTUser())return Response.json({}, {status:401})
 const params=new URL(req.url).searchParams
 const term=params.get('q')?.trim().slice(0,100)
 if(!term||term.length<2)return Response.json({}, {status:400})
 const barcode=/^\d{8,14}$/.test(term)
 const fields='product_name,product_name_vi,image_front_small_url,image_small_url,code,quantity'
 const base='https://world.openfoodfacts.org'
 const path=barcode?'/api/v2/product/'+term+'?product_type=all&fields='+fields:'/cgi/search.pl?search_simple=1&action=process&json=1&page_size=10&fields='+fields+'&search_terms='+encodeURIComponent(term)
 try{
 const res=await fetch(base+path,{headers:{'User-Agent':'ShunHome/0.4 (https://shun-home-tai-0622.wisefjord32.chatgpt.site)'},signal:AbortSignal.timeout(9500)})
 if(res.status===404)return Response.json([])
 if(!res.ok)throw Error()
 const body=await res.json() as {product?:Record<string,string>,products?:Record<string,string>[]}
 const list=body.product?[body.product]:body.products||[]
 return Response.json(list.map(p=>({
  title:[p.product_name_vi||p.product_name,p.quantity].filter(Boolean).join(' ').slice(0,130),
  code:String(p.code||''),url:p.image_front_small_url||p.image_small_url||''
 })).filter(p=>/^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+$/.test(p.url)&&/^\d{8,14}$/.test(p.code)).slice(0,6))
 }catch{return Response.json({}, {status:502})}
}
