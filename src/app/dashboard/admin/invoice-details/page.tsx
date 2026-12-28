"use client";
// Admin > Orders & delivery > Invoice details: the company details printed at the top of every invoice,
// and the customer website the invoice barcode opens. A change shows on the next invoice you print.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FileText, Printer } from "lucide-react";
import PhoneInput, { isFullPhone } from "@/components/PhoneInput";

const FIELDS = [
  { k: "invoiceCompany", label: "Company name", max: 80, placeholder: "Medixo", wide: false },
  { k: "invoicePhone", label: "Phone", max: 60, placeholder: "", wide: false },
  { k: "invoiceAddress", label: "Address", max: 200, placeholder: "747, East Jurain, Dhaka 1204", wide: true },
  { k: "invoiceEmail", label: "Email", max: 100, placeholder: "office.medixo@gmail.com", wide: false },
  { k: "invoiceWebsite", label: "Website (printed)", max: 120, placeholder: "https://medixo.vercel.app", wide: false },
] as const;
type Key = (typeof FIELDS)[number]["k"] | "customerSiteUrl";
const input = "mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30";

export default function InvoiceDetails() {
  const [saved, setSaved] = useState<Record<string, unknown> | null>(null);
  const [f, setF] = useState<Record<Key, string> | null>(null);
  const [busy, setBusy] = useState(false);

  const load = (s: Record<string, unknown>) => {
    setSaved(s);
    setF(Object.fromEntries([...FIELDS.map((x) => x.k), "customerSiteUrl"].map((k) => [k, String(s[k] ?? "")])) as Record<Key, string>);
  };
  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(load)
      .catch(() => toast.error("Could not load the invoice details"));
  }, []);
  if (!f || !saved) return <div className="h-64 animate-pulse rounded-xl bg-white" />;

  const dirty = (Object.keys(f) as Key[]).some((k) => String(saved[k] ?? "") !== f[k]);
  const save = async () => {
    // (an old number that does not fit does not stop the other details from being saved)
    if (f.invoicePhone && f.invoicePhone !== saved.invoicePhone && !isFullPhone(f.invoicePhone)) return toast.error("Phone: enter exactly 10 digits after +880");
    setBusy(true);
    // the other settings go back exactly as they are
    const fresh = await fetch("/api/admin/settings", { cache: "no-store" }).then((r) => r.json()).catch(() => saved);
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fresh, ...f }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast.error(d.message || "Could not save");
    load(d);
    toast.success("Saved. The next invoice you print shows it.");
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-bold text-gray-800">
          <FileText className="text-[#0F9D8F]" /> Invoice details
        </h1>
        <p className="mt-1 text-sm text-gray-600">Printed at the top of every invoice (Orders → Bulk actions → Print invoice).</p>
      </div>

      <section className="space-y-4 rounded-xl bg-white p-4 sm:p-6 shadow">
        <h2 className="text-lg font-semibold text-gray-800">Company</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((x) => (
            <label key={x.k} className={`text-sm text-gray-700 ${x.wide ? "sm:col-span-2" : ""}`}>
              {x.label}
              {x.k === "invoicePhone" ? (
                <>
                  <PhoneInput className={input} autoComplete="off" value={f.invoicePhone} onChange={(invoicePhone) => setF((old) => old && { ...old, invoicePhone })} />
                  {f.invoicePhone && !isFullPhone(f.invoicePhone) && <span className="mt-1 block text-xs text-red-600">Enter exactly 10 digits after +880.</span>}
                </>
              ) : (
                <input className={input} maxLength={x.max} placeholder={x.placeholder} value={f[x.k]} onChange={(e) => setF({ ...f, [x.k]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 sm:p-6 shadow">
        <h2 className="text-lg font-semibold text-gray-800">Barcode link</h2>
        <label className="block text-sm text-gray-700">
          Customer website (the barcode and QR on the invoice open this site)
          <input className={input} maxLength={200} placeholder="http://localhost:3000" value={f.customerSiteUrl} onChange={(e) => setF({ ...f, customerSiteUrl: e.target.value })} />
        </label>
        <p className="text-sm text-gray-600">
          Scanning opens <b>{(f.customerSiteUrl || "…").replace(/\/+$/, "")}/orders/&lt;invoice no&gt;</b>; the shop sees that order after signing in. Change it to the real address when the site goes live.
        </p>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow">
        <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-gray-500">
          <Printer size={14} /> How it looks on the invoice
        </p>
        <div className="font-[Arial] text-black">
          <div className="text-xl font-extrabold">{f.invoiceCompany || "Company name"}</div>
          <div className="text-xs leading-snug">
            {f.invoiceAddress && <div>{f.invoiceAddress}</div>}
            {(f.invoicePhone || f.invoiceEmail) && <div>{[f.invoicePhone && `Phone: ${f.invoicePhone}`, f.invoiceEmail].filter(Boolean).join("  ·  ")}</div>}
            {f.invoiceWebsite && <div>{f.invoiceWebsite.replace(/^https?:\/\//, "").replace(/\/+$/, "")}</div>}
          </div>
        </div>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <button onClick={save} disabled={!dirty || busy} className="rounded-xl bg-[#0F9D8F] px-6 py-3 font-semibold text-white shadow-lg disabled:opacity-40">
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
