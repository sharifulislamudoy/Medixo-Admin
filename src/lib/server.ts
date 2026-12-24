import "server-only";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {backend,cookieName,role} from "./config";
import type {Views} from "./views";
async function read(path:string){
  const token=(await cookies()).get(cookieName)?.value;
  if(!token) redirect("/login");
  const response=await fetch(backend+"/api/"+path,{cache:"no-store",headers:{authorization:"Bearer "+token}});
  if(response.status===401) redirect("/login");
  if(!response.ok) throw new Error("Medixo API request failed ("+response.status+")");
  return response;
}
export async function getServerSession(){
  const session=await (await read("auth/me")).json();
  if(session.user.role!==role) redirect("/login");
  return session;
}
export async function view<K extends keyof Views>(key:K,args:Record<string,string>={}):Promise<Views[K]>{
  const response=await read("views/"+key+"?"+new URLSearchParams(args));
  return JSON.parse(await response.text(),(key,value)=>
    typeof value==="string" && /^(createdAt|updatedAt|orderDate|deliveryDate|purchaseDate|timestamp)$/.test(key) ? new Date(value) : value);
}

export async function isRateChecker({totalOrders,totalPageViews,topPages}:{totalOrders:number;totalPageViews:number;topPages:string[]}){
  const token=(await cookies()).get(cookieName)?.value;
  const r=await fetch(backend+"/api/admin/activity/assessment",{method:"POST",cache:"no-store",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify({totalOrders,totalPageViews,topPages})});
  if(!r.ok) throw new Error("Unable to load activity assessment");
  return await r.json() as boolean;
}
/** Any admin GET endpoint as JSON (signed in as the current admin). */
export async function api<T>(path:string):Promise<T>{
  return (await read(path)).json() as Promise<T>;
}
