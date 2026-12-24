// Old procurement screens: a list is now viewed (and goods received) on its detail page.
import { redirect } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/dashboard/admin/procurement/${id}`);
}
