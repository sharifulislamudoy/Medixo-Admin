"use client";
import { supplierTransaction } from "@/lib/supplierTransaction";
import { FormEvent, useCallback, useEffect, useState } from "react";


type Profile = {
  name: string;
  shopName: string | null;
  address: string | null;
  bankName: string | null;
  bankBranch?: string | null;
  routingNumber?: string | null;
  accountName: string | null;
  accountNumber: string | null;
  mobileBankingType?: string | null;
  mobileBankingNumber?: string | null;
};
type Entry = {
  id: string;
  quantity: number | null;
  amount: string;
  note: string | null;
  createdAt: string;
  offer: { rate: string; item: { snapshotName: string; unit: string } } | null;
};
type Account = {
  vendor: Profile;
  todaySupply: string;
  todayPaid: string;
  due: string;
  payableNow: string;
  newDue: string;
  history: Entry[];
};
const metrics = [
  ["todaySupply", "Received today"],
  ["todayPaid", "Paid today"],
  ["payableNow", "Previous days still due"],
  ["newDue", "Today's balance due tomorrow"],
  ["due", "Total outstanding"],
] as const;
const fields = [
  ["name", "Supplier name"],
  ["address", "Address"],
  ["bankName", "Bank"],
  ["bankBranch", "Branch"],
  ["accountName", "Account holder"],
  ["accountNumber", "Account number"],
  ["routingNumber", "Routing number"],
  ["mobileBankingType", "Mobile banking"],
  ["mobileBankingNumber", "Mobile banking number"],
] as const;
const input = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#0F9D8F]";
const button = "rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm disabled:opacity-50";

export default function SupplierStatement({
  url,
  manage = false,
}: {
  url: string;
  manage?: boolean;
}) {
  const [data, setData] = useState<Account | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const r = await fetch(url, { cache: "no-store", signal });
      if (!r.ok) throw new Error("Could not load supplier statement.");
      setData(await r.json());
    },
    [url],
  );
  useEffect(() => {
    const abort = new AbortController();
    const refresh = () =>
      load(abort.signal).catch((e) => {
        if (!abort.signal.aborted) setMessage(e.message);
      });
    void refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      clearInterval(timer);
      abort.abort();
    };
  }, [load]);
  async function submit(event: FormEvent<HTMLFormElement>, payment: boolean) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(
      Array.from(new FormData(form), ([k, v]) => [k, String(v).trim()]),
    );
    setBusy(true);
    setMessage("");
    try {
      const base = url.replace(/\/account$/, "");
      if (payment) {
        await supplierTransaction(base + "/payments", values);
        form.reset();
      } else {
        const r = await fetch(base + "/profile", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(values),
        });
        if (!r.ok)
          throw new Error((await r.json()).message || "Profile update failed.");
      }
      setMessage(payment ? "Payment recorded." : "Profile saved.");
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Connection failed.");
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <p className="text-sm text-slate-500">{message || "Loading account…"}</p>;

  // Supplier's own view: everything in a few compact boxes,
  // so the product list starts right below it on a phone.
  if (!manage) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="grid grid-cols-3 gap-1.5 p-2 md:grid-cols-6 md:gap-2">
          {metrics.map(([key, label]) => (
            <div
              key={key}
              className={`min-w-0 rounded-lg px-2 py-1.5 sm:px-3 ${key === "due" ? "bg-teal-50" : "bg-slate-50"}`}
            >
              <p className="text-[10px] leading-tight font-medium uppercase tracking-wide text-slate-500">{label}</p>
              <p className={`break-words text-xs font-semibold sm:text-sm ${key === "due" ? "text-teal-800" : "text-slate-800"}`}>
                ৳{data[key]}
              </p>
            </div>
          ))}
        </div>
        <details className="border-t border-slate-100 px-3 py-2 text-sm">
          <summary className="cursor-pointer select-none text-teal-800">Statement details</summary>
          <div className="mt-2 space-y-3">
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {fields.map(([k, label]) => (
                <p key={k} className="text-slate-600">
                  <span className="text-slate-400">{label}:</span> {data.vendor[k] || "—"}
                </p>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Dates follow Asia/Dhaka. Payments settle the oldest outstanding supply first.
            </p>
            {data.history.length === 0 ? (
              <p className="text-slate-500">No transactions yet.</p>
            ) : (
              <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                {data.history.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 py-1.5">
                    <span className="min-w-0">
                      <span className="block truncate text-slate-700">
                        {e.offer
                          ? `${e.offer.item.snapshotName} · ${e.quantity} ${e.offer.item.unit} × ৳${e.offer.rate}`
                          : `Payment${e.note ? " · " + e.note : ""}`}
                      </span>
                      <time className="text-xs text-slate-400">
                        {new Date(e.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
                      </time>
                    </span>
                    <span className={`shrink-0 font-medium ${e.offer ? "text-slate-800" : "text-green-700"}`}>৳{e.amount}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </section>
    );
  }

  // Admin view (Vendors > supplier): statement first, then record a payment, then the history.
  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-gray-800">
          {data.vendor.name} <span className="font-normal text-gray-400">· Procurement statement</span>
        </h2>
        <p className="text-xs text-gray-500">Dates follow Asia/Dhaka. Payments settle the oldest outstanding supply first.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map(([key, label]) => (
          <div className={`rounded-lg px-3 py-2.5 ${key === "due" ? "bg-teal-50" : "bg-gray-50"}`} key={key}>
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</p>
            <p className={`text-lg font-semibold ${key === "due" ? "text-teal-800" : "text-gray-800"}`}>৳{data[key]}</p>
          </div>
        ))}
      </div>
      {message && (
        <p role="status" className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
          {message}
        </p>
      )}
      <form className="grid grid-cols-1 items-end gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-[1fr_2fr_auto]" onSubmit={(e) => submit(e, true)}>
        <label className="text-sm font-medium text-gray-700">
          Payment made (৳)
          <input className={input} name="amount" type="number" step=".01" min=".01" max={data.due} required />
        </label>
        <label className="text-sm font-medium text-gray-700">
          Payment reference / note
          <input className={input} name="note" maxLength={500} placeholder="e.g. DBBL transfer ref 12345" />
        </label>
        <button className={button} disabled={busy || Number(data.due) <= 0}>
          Record payment
        </button>
      </form>
      <details open className="rounded-lg border border-gray-200">
        <summary className="cursor-pointer select-none px-3 py-2.5 text-sm font-medium text-gray-700">Recent receipts and payments (latest 100)</summary>
        {data.history.length === 0 && <p className="px-3 pb-3 text-sm text-gray-500">No transactions yet.</p>}
        <ul className="max-h-[28rem] divide-y divide-gray-100 overflow-y-auto border-t border-gray-100">
          {data.history.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block text-gray-700">
                  {e.offer
                    ? `Received · ${e.offer.item.snapshotName} · ${e.quantity} ${e.offer.item.unit} × ৳${e.offer.rate}`
                    : "Payment"}
                </span>
                {e.note && <span className="block text-xs text-gray-500">{e.note}</span>}
                <time className="text-xs text-gray-400">{new Date(e.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</time>
              </span>
              <span className={`shrink-0 font-semibold ${e.offer ? "text-gray-800" : "text-green-700"}`}>৳{e.amount}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
