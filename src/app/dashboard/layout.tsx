import Link from "next/link";
import {Logout} from "@/lib/session-client";
export default function Layout({children}:{children:React.ReactNode}){return <><header className="flex flex-wrap items-center gap-5 border-b bg-white px-6 py-3 text-sm text-slate-800"><Link href="/" className="mr-auto font-bold">Medixo · Admin</Link><Logout/></header>{children}</>}
