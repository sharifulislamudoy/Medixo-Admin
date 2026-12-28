import Link from "next/link";
import {Logout} from "@/lib/session-client";
import {InstallButton,InstallProvider} from "@/components/InstallApp";
import {installMetadata,installViewport} from "@/lib/install-metadata";
export const metadata=installMetadata;
export const viewport=installViewport;
export default function Layout({children}:{children:React.ReactNode}){return <InstallProvider><header className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-5 border-b border-gray-200 bg-white px-3 py-3 sm:px-6 text-sm text-slate-800 print:hidden"><Link href="/" className="mr-auto font-bold">Medixo · Admin</Link><InstallButton/><Logout/></header>{children}</InstallProvider>}
