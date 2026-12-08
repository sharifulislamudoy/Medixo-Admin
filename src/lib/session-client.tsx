"use client";
import {createContext,useContext,useEffect,useState} from "react";
type Session = {user:{id:string; name:string; email:string; role:string}};
type State = {data:Session|null; status:"loading"|"authenticated"|"unauthenticated"};
const Context=createContext<State>({data:null,status:"loading"});
export function SessionProvider({children}:{children:React.ReactNode}){
  const [state,setState]=useState<State>({data:null,status:"loading"});
  useEffect(()=>{
    let active=true;
    fetch("/api/auth/me",{cache:"no-store"}).then(async r=>r.ok?await r.json():null).then(data=>{
      if(active)setState({data,status:data?"authenticated":"unauthenticated"});
    }).catch(()=>{if(active)setState({data:null,status:"unauthenticated"})});
    return ()=>{active=false};
  },[]);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useSession(){return useContext(Context)}
export async function signOut(options?:{callbackUrl?:string}){
  const r=await fetch("/api/auth/logout",{method:"POST"});
  if(r.ok) location.replace(options?.callbackUrl || "/login");
}
export function Logout(){return <button onClick={()=>signOut()} className="cursor-pointer underline">Sign out</button>}
