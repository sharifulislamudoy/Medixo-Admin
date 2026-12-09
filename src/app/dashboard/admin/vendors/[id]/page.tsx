import SupplierStatement from "@/components/SupplierStatement";
import Link from "next/link";


export default async function VendorAccount({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="max-w-4xl space-y-4 text-slate-900">
      <Link className="underline" href="/dashboard/admin/vendors">
        All suppliers
      </Link>
      <SupplierStatement
        key={id}
        url={"/api/admin/vendors/" + encodeURIComponent(id) + "/account"}
        manage
      />
    </main>
  );
}
