import Link from "next/link";
import {Logout} from "@/lib/session-client";
import {InstallButton,InstallProvider} from "@/components/InstallApp";
import {installMetadata,installViewport} from "@/lib/install-metadata";
export const metadata=installMetadata;
export const viewport=installViewport;
export default function Layout({children}:{children:React.ReactNode}){return <InstallProvider><header className="flex flex-wrap items-center gap-5 border-b border-gray-200 bg-white px-6 py-3 text-sm text-slate-800 print:hidden"><Link href="/" className="mr-auto font-bold">Medixo · Admin</Link><InstallButton/><Logout/></header>{children}</InstallProvider>}
