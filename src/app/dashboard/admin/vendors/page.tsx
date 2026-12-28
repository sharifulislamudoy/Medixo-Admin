"use client";
// Buying > Vendors: every supplier with contact, supplier-link access and payment details
// (bank / mobile banking, with one-click copy for paying them).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Copy, KeyRound, Landmark, Mail, Pencil, Phone, Plus, Search, Smartphone, Truck, X } from "lucide-react";
import VendorForm, { type Vendor } from "@/components/admin/VendorForm";

/** Everything the bank (or bKash) needs, ready to paste. */
function paymentText(v: Vendor) {
  const lines: string[] = [];
  if (v.accountNumber)
    lines.push(
      ...[
        v.accountName && `Account name: ${v.accountName}`,
        `Account number: ${v.accountNumber}`,
        v.bankName && `Bank: ${v.bankName}`,
        v.bankBranch && `Branch: ${v.bankBranch}`,
        v.routingNumber && `Routing: ${v.routingNumber}`,
      ].filter(Boolean) as string[],
    );
  if (v.mobileBankingNumber) lines.push(`${v.mobileBankingType}: ${v.mobileBankingNumber}`);
  return lines.join("\n");
}
const masked = (n: string) => (n.length > 6 ? `${n.slice(0, 3)}•••${n.slice(-4)}` : n);

export default function Vendors() {
  const [vendors, setVendors] = useState<Vendor[] | null>(null);
  const [editing, setEditing] = useState<Vendor | "new" | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "nobank" | "link">("all");

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/vendors", { cache: "no-store" });
    if (!r.ok) return toast.error("Could not load suppliers");
    setVendors((await r.json()).suppliers);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (vendors ?? [])
      .filter((v) => (filter === "nobank" ? !v.accountNumber && !v.mobileBankingNumber : filter === "link" ? !!v.bidEmail : true))
      .filter((v) => !t || [v.name, v.shopName, v.phone, v.email, v.bankName].some((x) => x?.toLowerCase().includes(t)));
  }, [vendors, q, filter]);

  async function access(v: Vendor) {
    const email = prompt("E-mail this supplier signs in with on the supplier link (/supplier).\nLeave empty to turn access off.", v.bidEmail || v.email || "");
    if (email === null) return;
    const r = await fetch(`/api/admin/vendors/${v.id}/bid-access`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: email.trim() || null }),
    });
    if (!r.ok) return toast.error((await r.json().catch(() => ({}))).message || "Update failed");
    toast.success(email.trim() ? "Supplier link access on" : "Supplier link access off");
    await load();
  }

  const noBank = (vendors ?? []).filter((v) => !v.accountNumber && !v.mobileBankingNumber).length;

  return (
    <div className="space-y-5 xl:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-800">
            <Truck className="text-[#0F9D8F]" /> Suppliers
          </h1>
          <p className="text-sm text-gray-500">Contact, supplier-link access and how to pay each supplier.</p>
        </div>
        <button onClick={() => setEditing("new")} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm">
          <Plus size={16} /> Add supplier
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, shop, phone, bank" className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-800" />
        </div>
        <div className="flex rounded-lg bg-gray-100 p-0.5 text-sm">
          {(
            [
              ["all", `All (${vendors?.length ?? 0})`],
              ["link", "Link access"],
              ["nobank", `No payment details (${noBank})`],
            ] as const
          ).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`rounded-md px-3 py-1.5 ${filter === k ? "bg-white font-medium text-[#0F9D8F] shadow-sm" : "text-gray-600"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {!vendors && <p className="py-10 text-center text-sm text-gray-500">Loading…</p>}
      {vendors && !shown.length && <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">No suppliers match.</div>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {shown.map((v) => (
          <article key={v.id} className="flex flex-col rounded-xl border border-gray-200 bg-white shadow-sm">
            <header className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-gray-800">{v.name}</p>
                <p className="truncate text-sm text-gray-500">{v.shopName || "—"}</p>
              </div>
              <button
                onClick={() => access(v)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${v.bidEmail ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}
                title={v.bidEmail ? `Signs in on /supplier with ${v.bidEmail}. Click to change.` : "Click to give supplier-link access"}
              >
                <KeyRound size={11} className="mr-1 inline" />
                {v.bidEmail ? "Link access" : "No link access"}
              </button>
            </header>

            <div className="grid grid-cols-1 flex-1 gap-3 px-4 py-3 text-sm sm:grid-cols-2">
              <div className="space-y-1 text-gray-600">
                <p className="flex items-center gap-1.5">
                  <Phone size={13} className="text-gray-400" /> {v.phone || "—"}
                </p>
                <p className="flex items-center gap-1.5 truncate">
                  <Mail size={13} className="text-gray-400" /> {v.email || v.bidEmail || "—"}
                </p>
                {v.address && <p className="truncate text-xs text-gray-500">{v.address}</p>}
              </div>
              <div className="space-y-1.5">
                {v.accountNumber ? (
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                      <Landmark size={13} className="text-[#156A98]" /> {v.bankName || "Bank"}
                      {v.bankBranch ? <span className="font-normal text-gray-500">· {v.bankBranch}</span> : null}
                    </p>
                    <p className="font-mono text-xs text-gray-700">{masked(v.accountNumber)}</p>
                    {v.accountName && <p className="truncate text-xs text-gray-500">{v.accountName}</p>}
                  </div>
                ) : null}
                {v.mobileBankingNumber ? (
                  <p className="flex items-center gap-1.5 rounded-lg bg-pink-50 px-2.5 py-1.5 text-xs text-gray-700">
                    <Smartphone size={13} className="text-pink-600" /> <b>{v.mobileBankingType}</b> <span className="font-mono">{v.mobileBankingNumber}</span>
                  </p>
                ) : null}
                {!v.accountNumber && !v.mobileBankingNumber && <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">No payment details yet</p>}
              </div>
            </div>

            <footer className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-2.5">
              <button onClick={() => setEditing(v)} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                <Pencil size={13} /> Edit
              </button>
              <button
                disabled={!paymentText(v)}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(paymentText(v));
                    toast.success("Payment details copied");
                  } catch {
                    toast.error("Could not copy");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              >
                <Copy size={13} /> Copy payment details
              </button>
              <Link href={`/dashboard/admin/vendors/${v.id}`} className="ml-auto text-xs font-medium text-[#156A98] hover:underline">
                Statement & payments →
              </Link>
            </footer>
          </article>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={() => setEditing(null)}>
          <div className="my-6 w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-800">{editing === "new" ? "Add supplier" : `Edit ${editing.name}`}</h2>
              <button onClick={() => setEditing(null)} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <VendorForm
              vendor={editing === "new" ? null : editing}
              onCancel={() => setEditing(null)}
              onSaved={async () => {
                setEditing(null);
                await load();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
