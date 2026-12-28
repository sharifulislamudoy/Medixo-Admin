import {InstallProvider} from "@/components/InstallApp";
import {installMetadata,installViewport} from "@/lib/install-metadata";
export const metadata=installMetadata;
export const viewport=installViewport;
export default function Layout({children}:{children:React.ReactNode}){return <InstallProvider>{children}</InstallProvider>}
