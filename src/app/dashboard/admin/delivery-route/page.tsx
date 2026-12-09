"use client";
import {useEffect,useState} from "react";
import AssignBoyToCodeModal from "@/components/admin/delivery/AssignBoyToCodeModal";

type Code={id:string;code:string;users:{id:string;name:string}[]};
const path="/api/admin/delivery/delivery-codes";

export default function DeliveryRoutes(){
  const [codes,setCodes]=useState<Code[]>([]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [assign,setAssign]=useState<Code|null>(null);
  async function load(){
    const res=await fetch(path,{cache:"no-store"});
    if(!res.ok)throw new Error("Could not load delivery codes.");
    setCodes(await res.json());
  }
  useEffect(()=>{load().catch(e=>setMessage(e.message));},[]);
  async function save(url:string,method:string,data?:object){
    setBusy(true);setMessage("");
    try{
      const res=await fetch(url,{method,headers:{"content-type":"application/json"},body:data?JSON.stringify(data):undefined});
      if(!res.ok)throw new Error((await res.json()).error || "Update failed");
      await load();
      return true;
    }catch(e){setMessage(e instanceof Error?e.message:"Connection failed.");return false;}
    finally{setBusy(false);}
  }
  return <section className="max-w-4xl space-y-5 p-5 text-slate-900">
    <h1 className="text-2xl font-bold">Delivery codes</h1>
    <form className="flex flex-wrap gap-3" onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget;
      if(await save(path,"POST",{code:new FormData(form).get("code")}))form.reset();
    }}>
      <label>New delivery code <input className="rounded border p-2" name="code" placeholder="JT-01" required maxLength={32}/></label>
      <button disabled={busy} className="rounded bg-teal-700 px-4 text-white">Create code</button>
    </form>
    {message && <p role="alert">{message}</p>}
    <table className="w-full bg-white text-left"><thead><tr><th>Code</th><th>Delivery partner</th><th>Actions</th></tr></thead>
    <tbody>{codes.map(c=><tr key={c.id} className="border-t"><td className="p-2 font-medium">{c.code}</td>
      <td>{c.users.map(v=>v.name).join(", ")||"Unassigned"}</td>
      <td className="flex flex-wrap gap-3 p-2 text-teal-800">
        {!c.users.length && <button disabled={busy} onClick={()=>setAssign(c)}>Assign partner</button>}
        {c.users.map(v=><button key={v.id} disabled={busy} onClick={()=>{if(confirm("Unassign "+v.name+" from "+c.code+"?"))void save("/api/admin/users/"+v.id+"/delivery-code","PUT",{deliveryCodeId:null});}}>Unassign {v.name}</button>)}
        <button disabled={busy} onClick={()=>{const code=prompt("New code",c.code);if(code && code!==c.code)void save(path+"/"+c.id,"PUT",{code});}}>Rename</button>
        <button disabled={busy} onClick={()=>{if(confirm("Delete unused code "+c.code+"?"))void save(path+"/"+c.id,"DELETE");}}>Delete</button>
      </td></tr>)}</tbody></table>
    <AssignBoyToCodeModal isOpen={!!assign} deliveryCode={assign} onClose={()=>setAssign(null)} onSuccess={()=>{load().catch(e=>setMessage(e.message));}}/>
  </section>;
}
