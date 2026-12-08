import { getServerSession } from "@/lib/server";
import { redirect } from "next/navigation";
import DeliveryShipmentClient from "@/components/admin/DeliveryShipmentClient";


export default async function DeliveryShipmentPage() {
  const session = await getServerSession();
  if (!session?.user || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  return <DeliveryShipmentClient />;
}
