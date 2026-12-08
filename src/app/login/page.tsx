"use client";
import {FormEvent,useState} from "react";
import Link from "next/link";
export default function Login(){
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); setBusy(true); setError("");
    const data=Object.fromEntries(new FormData(e.currentTarget));
    try{
      const res=await fetch("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
      if(!res.ok){const result=await res.json();throw new Error(result.message || result.error || "Sign-in failed")}
      location.replace("/");
    }catch(e){setError(e instanceof Error?e.message:"Unable to connect");setBusy(false)}
  }
  return <main className="grid min-h-screen place-items-center bg-slate-50 px-5"><form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm">
    <img src="/Logo.png" alt="Medixo" className="mb-7 h-12 w-auto"/>
    <h1 className="mb-6 text-2xl font-bold">Admin sign in</h1>
    <label className="mb-4 block">Phone number<input className="mt-1 block w-full rounded border p-3" name="phone" type="tel" autoComplete="username" required/></label>
    <label className="mb-5 block">Password<input className="mt-1 block w-full rounded border p-3" name="password" type="password" autoComplete="current-password" required/></label>
    {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
    <button disabled={busy} className="w-full rounded bg-teal-700 p-3 font-semibold text-white">{busy?"Signing in…":"Sign in"}</button>
    
  </form></main>
}
