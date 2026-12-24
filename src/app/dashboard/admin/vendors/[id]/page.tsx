"use client";
// One supplier: details (edit) + statement, dues and payments.
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import SupplierStatement from "@/components/SupplierStatement";
import VendorForm, { type Vendor } from "@/components/admin/VendorForm";

export default function VendorAccount({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [version, setVersion] = useState(0);
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/vendors", { cache: "no-store" });
    if (r.ok) setVendor(((await r.json()).suppliers as Vendor[]).find((v) => v.id === id) ?? null);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="max-w-4xl space-y-5 p-4 text-slate-900 md:p-6">
      <Link className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800" href="/dashboard/admin/vendors">
        <ArrowLeft size={16} /> All suppliers
      </Link>
      {/* statement on top, details below */}
      <SupplierStatement key={id + version} url={"/api/admin/vendors/" + encodeURIComponent(id) + "/account"} manage />
      <details className="rounded-xl border border-gray-200 bg-white shadow-sm" open={!!vendor && !vendor.accountNumber && !vendor.mobileBankingNumber}>
        <summary className="cursor-pointer px-5 py-4 font-semibold text-gray-800">Supplier & payment details</summary>
        <div className="px-5 pb-5">
          {vendor ? (
            <VendorForm
              key={vendor.id + version}
              vendor={vendor}
              onSaved={async () => {
                await load();
                setVersion((x) => x + 1);
              }}
            />
          ) : (
            <p className="text-sm text-gray-500">Loading…</p>
          )}
        </div>
      </details>
    </main>
  );
}
