// Cloudflare Access authentication. Never trust an unsigned email header.
let keyCache=null;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const decode=s=>JSON.parse(new TextDecoder().decode(bytes(s)));
export async function identity(req,env){
 const domain=String(env.ACCESS_TEAM_DOMAIN||"").trim().replace(/\/+$/,""),aud=String(env.ACCESS_AUD||"").trim(),token=req.headers.get("Cf-Access-Jwt-Assertion");
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain)||!aud||!token||token.length>16000)return null;
 try{
  const [h,p,s,...rest]=token.split(".");if(!h||!p||!s||rest.length)return null;
  const header=decode(h),payload=decode(p),now=Math.floor(Date.now()/1000);
  if(header.alg!=="RS256"||typeof header.kid!=="string"||payload.iss!==domain||payload.type!=="app"||!Array.isArray(payload.aud)||!payload.aud.includes(aud)||!Number.isFinite(payload.exp)||payload.exp<=now||!Number.isFinite(payload.iat)||payload.iat>now+60||(payload.nbf!==undefined&&(!Number.isFinite(payload.nbf)||payload.nbf>now+60)))return null;
  if(!keyCache||keyCache.domain!==domain||keyCache.until<Date.now()||!keyCache.keys.some(k=>k.kid===header.kid)){
   const r=await fetch(domain+"/cdn-cgi/access/certs",{redirect:"error",signal:AbortSignal.timeout(8000)});if(!r.ok)return null;const j=await r.json();if(!Array.isArray(j.keys))return null;keyCache={domain,keys:j.keys,until:Date.now()+300000}
  }
  const jwk=keyCache.keys.find(k=>k.kid===header.kid&&k.kty==="RSA");if(!jwk)return null;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,bytes(s),new TextEncoder().encode(h+"."+p)))return null;
  const email=String(payload.email||"").trim().toLowerCase(),sub=String(payload.sub||"");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!sub)return null;
  return {email,sub};
 }catch{return null}
}
export function allowedMember(user,env,shared){
 const owner=String(env.OWNER_EMAIL||"").trim().toLowerCase(),partner=String(env.PARTNER_EMAIL||"").trim().toLowerCase();
 if(!owner||!user)return null;
 if(user.email===owner)return {...user,role:"Anh",closetId:"family",storageId:shared?"family":"home-owner"};
 if(partner&&partner!==owner&&user.email===partner)return {...user,role:"Be",closetId:"family",storageId:shared?"family":"home-partner"};
 return null
}
