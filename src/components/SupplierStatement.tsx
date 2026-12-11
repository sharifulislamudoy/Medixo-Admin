"use client";
import { supplierTransaction } from "@/lib/supplierTransaction";
import { FormEvent, useCallback, useEffect, useState } from "react";


type Profile = {
  name: string;
  shopName: string | null;
  address: string | null;
  bankName: string | null;
  accountName: string | null;
  accountNumber: string | null;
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
  ["bankName", "Bank and branch"],
  ["accountName", "Account holder"],
  ["accountNumber", "Account number"],
] as const;
const input = "mt-1 block w-full rounded border p-2";
const button = "rounded bg-teal-800 px-4 py-2 text-white disabled:opacity-50";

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

  // Supplier's own view: everything in one compact, horizontally scrollable line,
  // so the product list starts right below it on a phone.
  if (!manage) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex gap-2 overflow-x-auto p-2 [scrollbar-width:none]">
          {metrics.map(([key, label]) => (
            <div
              key={key}
              className={`shrink-0 rounded-lg px-3 py-1.5 ${key === "due" ? "bg-teal-50" : "bg-slate-50"}`}
            >
              <p className="whitespace-nowrap text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
              <p className={`whitespace-nowrap text-sm font-semibold ${key === "due" ? "text-teal-800" : "text-slate-800"}`}>
                ৳{data[key]}
              </p>
            </div>
          ))}
        </div>
        <details className="border-t border-slate-100 px-3 py-2 text-sm">
          <summary className="cursor-pointer select-none text-teal-800">Statement details</summary>
          <div className="mt-2 space-y-3">
            <div className="grid gap-1 sm:grid-cols-2">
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
              <ul className="max-h-64 divide-y overflow-y-auto">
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

  return (
    <section className="space-y-4 rounded-xl border bg-white p-4">
      <h2 className="text-xl font-semibold">
        {data.vendor.name} · Procurement statement
      </h2>
      <div className="grid gap-2 sm:grid-cols-3">
        {metrics.map(([key, label]) => (
          <div className="rounded bg-slate-50 p-3" key={key}>
            <p>{label}</p>
            <strong>৳{data[key]}</strong>
          </div>
        ))}
      </div>
      <p className="text-sm">
        Dates follow Asia/Dhaka. Payments settle the oldest outstanding supply
        first.
      </p>
      {message && <p role="status">{message}</p>}
      {manage ? (
        <>
          <details>
            <summary>Edit supplier and bank details</summary>
            <form
              className="grid gap-3 py-3 sm:grid-cols-2"
              onSubmit={(e) => submit(e, false)}
            >
              {fields.map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    className={input}
                    name={k}
                    required={k === "name"}
                    defaultValue={data.vendor[k] || ""}
                  />
                </label>
              ))}
              <button className={button} disabled={busy}>
                Save profile
              </button>
            </form>
          </details>
          <form
            className="grid gap-3 rounded border p-3 sm:grid-cols-2"
            onSubmit={(e) => submit(e, true)}
          >
            <label>
              Payment made (৳)
              <input
                className={input}
                name="amount"
                type="number"
                step=".01"
                min=".01"
                max={data.due}
                required
              />
            </label>
            <label>
              Payment reference / note
              <input className={input} name="note" maxLength={500} />
            </label>
            <button className={button} disabled={busy || Number(data.due) <= 0}>
              Record payment
            </button>
          </form>
        </>
      ) : (
        <details>
          <summary>Supplier and bank details</summary>
          {fields.map(([k, label]) => (
            <p key={k}>
              {label} · {data.vendor[k] || "—"}
            </p>
          ))}
        </details>
      )}
      <details open={manage}>
        <summary>Recent receipts and payments (latest 100)</summary>
        {data.history.length === 0 && <p>No transactions yet.</p>}
        <ul className="divide-y">
          {data.history.map((e) => (
            <li key={e.id} className="py-2">
              <time>
                {new Date(e.createdAt).toLocaleString("en-GB", {
                  timeZone: "Asia/Dhaka",
                })}
              </time>
              <p>
                {e.offer
                  ? `Received · ${e.offer.item.snapshotName} · ${e.quantity} ${e.offer.item.unit} × ৳${e.offer.rate}`
                  : "Payment"}{" "}
                · ৳{e.amount}
              </p>
              {e.note && <p>{e.note}</p>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
