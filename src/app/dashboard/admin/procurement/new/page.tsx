// New lists are started from Admin > Buying ("Start buying").
import { redirect } from "next/navigation";

export default function Page() {
  redirect("/dashboard/admin/buying");
}
