import {NextRequest,NextResponse} from "next/server";
import {backend,cookieName,role} from "./lib/config";
export async function proxy(req:NextRequest){
  const path=req.nextUrl.pathname;
  if(/^\/p\/[a-f0-9]{48}\/?$/.test(path) || path==="/supplier" || path==="/login" || path==="" || path.startsWith("/api/") || path.startsWith("/_next/") ||
    ["/favicon.ico","/Logo.png","/manifest.json","/sw.js","/og-image.jpg"].includes(path) || path.startsWith("/icons/"))
    return NextResponse.next();
  const token=req.cookies.get(cookieName)?.value;
  if(token){
    const res=await fetch(backend+"/api/auth/me",{cache:"no-store",headers:{authorization:"Bearer "+token}});
    if(res.ok && (await res.json()).user.role===role) return NextResponse.next();
    if(res.status>=500) return new NextResponse("Medixo service is unavailable",{status:503});
  }
  const res=NextResponse.redirect(new URL("/login",req.url));
  res.cookies.delete(cookieName);
  return res;
}
