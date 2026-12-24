// Old per-list supplier links now open the one fixed supplier page.
import { redirect } from "next/navigation";

export default function Page() {
  redirect("/supplier");
}
