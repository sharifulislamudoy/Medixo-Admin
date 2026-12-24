import Link from "next/link";
import {Logout} from "@/lib/session-client";
export default function Layout({children}:{children:React.ReactNode}){return <><header className="flex flex-wrap items-center gap-5 border-b border-gray-200 bg-white px-6 py-3 text-sm text-slate-800 print:hidden"><Link href="/" className="mr-auto font-bold">Medixo · Admin</Link><Logout/></header>{children}</>}
