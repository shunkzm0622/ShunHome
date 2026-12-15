import {identity,allowedMember} from "./auth.mjs";
const SHARED=false;
const APP_PAGE="/home.html";
const LIMIT=SHARED?8_000_000:1_800_000;
const reply=(v,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const valid=x=>!!x&&typeof x==="object"&&!Array.isArray(x)&&(SHARED?["items","outfits","logs","categories","tags","audit"]:["stock","members","cats","logs"]).every(k=>Array.isArray(x[k]))&&(!SHARED||!!x.counters&&typeof x.counters==="object"&&!Array.isArray(x.counters)&&(x.plans===undefined||Array.isArray(x.plans)));
function info(a){return SHARED?{userId:a.sub,email:a.email,closetId:a.closetId,role:a.role}:{userId:a.sub,email:a.email,role:a.role}}
export async function sync(req,env,a){
 const id=a.storageId, row=await env.DB.prepare("SELECT rev,data,object_key FROM snapshots WHERE id=?").bind(id).first();
 if(req.method==="GET"){
  if(!row)return reply({...info(a),rev:0});
  let data;
  if(row.object_key){const object=await env.MEDIA.get(row.object_key);if(!object)return reply({error:"snapshot unavailable"},503);data=await object.json()}else data=JSON.parse(row.data);
  return reply({...info(a),rev:row.rev,data})
 }
 if(req.method!=="POST")return reply({},405);
 if(req.headers.get("X-Shun")!=="sync"||req.headers.get("Sec-Fetch-Site")==="cross-site"||(req.headers.get("Origin")&&req.headers.get("Origin")!==new URL(req.url).origin))return reply({},403);
 if(Number(req.headers.get("Content-Length"))>LIMIT+4096)return reply({},413);
 const raw=await req.text();if(new TextEncoder().encode(raw).length>LIMIT+4096)return reply({},413);
 let p;try{p=JSON.parse(raw)}catch{return reply({},400)}
 if(!p||!Number.isSafeInteger(p.rev)||p.rev<0||!valid(p.data))return reply({},400);
 if(p.rev!==(row?.rev||0))return reply({},409);
 const data=JSON.stringify(p.data);if(new TextEncoder().encode(data).length>LIMIT)return reply({},413);
 let objectKey=null;
 // Closet snapshots, including already compressed images, are stored privately in R2.
 // D1 stores the committed revision and pointer. Immutable keys avoid concurrent overwrite.
 if(SHARED){objectKey="closets/"+id+"/"+(p.rev+1)+"-"+crypto.randomUUID()+".json";await env.MEDIA.put(objectKey,data,{httpMetadata:{contentType:"application/json"}})}
 let result;
 try{
  result=p.rev===0?await env.DB.prepare("INSERT OR IGNORE INTO snapshots(id,rev,data,object_key) VALUES(?,1,?,?)").bind(id,SHARED?null:data,objectKey).run():await env.DB.prepare("UPDATE snapshots SET rev=rev+1,data=?,object_key=? WHERE id=? AND rev=?").bind(SHARED?null:data,objectKey,id,p.rev).run()
 }catch(e){/* The outcome of a failed network request can be ambiguous; retain object. */throw e}
 if(result.meta.changes!==1){if(objectKey)try{await env.MEDIA.delete(objectKey)}catch{}return reply({},409)}
 return reply({...info(a),rev:p.rev+1})
}
async function products(req){
 const term=new URL(req.url).searchParams.get("q")?.trim().slice(0,100);if(!term||term.length<2)return reply({},400);
 const fields="product_name,product_name_vi,image_front_small_url,image_small_url,code,quantity",barcode=/^\d{8,14}$/.test(term);
 const path=barcode?"/api/v2/product/"+term+"?product_type=all&fields="+fields:"/cgi/search.pl?search_simple=1&action=process&json=1&page_size=10&fields="+fields+"&search_terms="+encodeURIComponent(term);
 try{const r=await fetch("https://world.openfoodfacts.org"+path,{headers:{"User-Agent":"ShunHome/1.0 Cloudflare migration"},signal:AbortSignal.timeout(9500)});if(r.status===404)return reply([]);if(!r.ok)return reply({},502);const b=await r.json();return reply((b.product?[b.product]:b.products||[]).map(p=>({title:[p.product_name_vi||p.product_name,p.quantity].filter(Boolean).join(" ").slice(0,130),code:String(p.code||""),url:p.image_front_small_url||p.image_small_url||""})).filter(p=>/^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+$/.test(p.url)&&/^\d{8,14}$/.test(p.code)).slice(0,6))}catch{return reply({},502)}
}
export default {async fetch(req,env){
 try{
  const user=await identity(req,env);if(!user)return reply({error:"Cloudflare Access authentication required"},401);
  const a=allowedMember(user,env,SHARED);if(!a)return reply({},403);
  const u=new URL(req.url);
  if(u.pathname==="/api/account"&&req.method==="GET")return reply(info(a));
  if(u.pathname==="/api/sync")return await sync(req,env,a);
  if(!SHARED&&u.pathname==="/api/products"&&req.method==="GET")return await products(req);
  if(u.pathname.startsWith("/api/"))return reply({},404);
  if(u.pathname==="/signout-with-chatgpt"||u.pathname==="/signout")return Response.redirect(u.origin+"/cdn-cgi/access/logout",302);
  if(u.pathname==="/signin-with-chatgpt"||u.pathname==="/")return Response.redirect(u.origin+APP_PAGE,302);
  if(req.method!=="GET"&&req.method!=="HEAD")return reply({},405);
  const response=await env.ASSETS.fetch(req);const headers=new Headers(response.headers);headers.set("Cache-Control","private, no-store");headers.set("X-Content-Type-Options","nosniff");return new Response(response.body,{status:response.status,headers});
 }catch{return reply({error:"Service unavailable; local data is unchanged"},503)}
}};
