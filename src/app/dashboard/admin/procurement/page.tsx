// Procurements were replaced by Buying (one list, one supplier link). Old lists are in Buying history.
import { redirect } from "next/navigation";

export default function Page() {
  redirect("/dashboard/admin/buying/history");
}
