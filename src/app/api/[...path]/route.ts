import {NextRequest, NextResponse} from "next/server";
import {backend,cookieName,role} from "@/lib/config";
const deviceCookie="medixo_device";
type Context={params:Promise<{path:string[]}>};
async function forward(req:NextRequest,{params}:Context){
  const parts=(await params).path;
  if(parts.some(p=>!p || p==="." || p===".." || /[/\\?#]/.test(p))) return new Response(null,{status:400});
  const path=parts.join("/");
  const origin=req.headers.get("origin");
  if(req.method!=="GET" && origin && new URL(origin).host!==req.headers.get("host")) return new Response(null,{status:403});
  if(path.startsWith("register") && path!=="none") return new Response(null,{status:404});
  const supplier=parts[0]==="supplier";
  const sessionCookie=supplier?"medixo_vendor_session":cookieName;
  const token=req.cookies.get(sessionCookie)?.value;
  // Media uploads are multipart/form-data: pass the raw body and its boundary through unchanged.
  const incomingType=req.headers.get("content-type")||"";
  const multipart=incomingType.toLowerCase().startsWith("multipart/form-data");
  const headers=new Headers({"content-type":multipart?incomingType:"application/json"});
  if(token) headers.set("authorization","Bearer "+token);
  let body:string|ArrayBuffer|undefined=req.method==="GET"?undefined:multipart?await req.arrayBuffer():await req.text();
  const login=path==="auth/login" && req.method==="POST";
  // Sign-in history (Reports > Session analytics): which device, browser and address signs in.
  // The device id is a random value this browser keeps for a year; it tells one phone from another.
  const knownDevice=req.cookies.get(deviceCookie)?.value;
  const deviceId=knownDevice && /^[A-Za-z0-9-]{8,64}$/.test(knownDevice)?knownDevice:crypto.randomUUID();
  if(login){
    const ip=(req.headers.get("x-forwarded-for")||req.headers.get("x-real-ip")||"").split(",")[0].trim();
    if(ip) headers.set("x-client-ip",ip);
    const ua=req.headers.get("user-agent");
    if(ua) headers.set("x-client-ua",ua);
    try {body=JSON.stringify({...JSON.parse(typeof body==="string" && body ? body : "{}"),role,deviceId})}
    catch{return Response.json({error:"Invalid login form"},{status:400})}
  }
  const res=await fetch(backend+"/api/"+parts.map(encodeURIComponent).join("/")+req.nextUrl.search,{method:req.method,body,headers,cache:"no-store",redirect:"error"});
  const verify=supplier && parts.length===3 && parts[2]==="verify" && req.method==="POST";
  if((login || verify) && res.ok){
    const out=NextResponse.json({ok:true});
    const session = await res.json();
    if(login) out.cookies.set(deviceCookie,deviceId,{httpOnly:true,sameSite:"lax",path:"/",secure:req.nextUrl.protocol==="https:",maxAge:31536000});
    out.cookies.set(sessionCookie,session.token,{httpOnly:true,sameSite:"lax",path:supplier?"/api/supplier":"/",secure:req.nextUrl.protocol==="https:",maxAge:supplier?session.maxAge:604800});
    return out;
  }
  const out=new NextResponse(res.status===204?null:await res.arrayBuffer(),{status:res.status,headers:{"content-type":res.headers.get("content-type")||"application/json","cache-control":"no-store"}});
  if(supplier && parts[2]==="logout") out.cookies.set(sessionCookie,"",{path:"/api/supplier",maxAge:0});
  if(path==="auth/logout") out.cookies.delete(cookieName);
  return out;
}
export {forward as GET,forward as POST,forward as PUT,forward as PATCH,forward as DELETE};
