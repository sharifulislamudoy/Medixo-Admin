import "./globals.css";
import {SessionProvider} from "@/lib/session-client";
import {Toaster} from "react-hot-toast";
// staff only: keep it out of Google
export const metadata={title:"Medixo | Admin",robots:{index:false,follow:false}};
export default function Root({children}:{children:React.ReactNode}){
  return <html lang="en"><body><SessionProvider>{children}<Toaster/></SessionProvider></body></html>;
}
