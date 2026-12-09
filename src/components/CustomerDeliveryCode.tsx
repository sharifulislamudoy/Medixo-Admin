"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
type Code={id:string;code:string};
export default function CustomerDeliveryCode({userId,current}:{userId:string;current:Code|null}){
  const router=useRouter();
  const [codes,setCodes]=useState<Code[]|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function edit(){
    setBusy(true);setMessage("");
    try{
      const res=await fetch("/api/public/delivery-codes",{cache:"no-store"});
      if(!res.ok)throw new Error("Could not load codes.");
      setCodes(await res.json());
    }catch(e){setMessage(e instanceof Error?e.message:"Connection failed.");}
    finally{setBusy(false);}
  }
  return <div>{codes===null?<button className="text-teal-800 underline" disabled={busy} onClick={edit}>{current?.code || "Assign code"}</button>:
    <form onSubmit={async e=>{
      e.preventDefault();setBusy(true);setMessage("");
      const deliveryCodeId=new FormData(e.currentTarget).get("code");
      try{
        const res=await fetch("/api/admin/users/"+userId+"/delivery-code",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({deliveryCodeId})});
        if(!res.ok)throw new Error((await res.json()).error || "Could not assign code.");
        setCodes(null);router.refresh();
      }catch(e){setMessage(e instanceof Error?e.message:"Connection failed.");}
      finally{setBusy(false);}
    }}>
      <select name="code" required defaultValue={current?.id||""} aria-label="Customer delivery code">
        <option value="">Select code</option>{codes.map(c=><option key={c.id} value={c.id}>{c.code}</option>)}
      </select>
      <button className="px-2 text-teal-800" disabled={busy}>Save</button><button type="button" onClick={()=>setCodes(null)}>Cancel</button>
    </form>}{message && <p role="alert">{message}</p>}</div>;
}
