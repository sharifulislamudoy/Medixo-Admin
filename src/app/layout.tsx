import "./globals.css";
import {SessionProvider} from "@/lib/session-client";
import {Toaster} from "react-hot-toast";
export const metadata={title:"Medixo | Admin"};
export default function Root({children}:{children:React.ReactNode}){
  return <html lang="en"><body><SessionProvider>{children}<Toaster/></SessionProvider></body></html>;
}
