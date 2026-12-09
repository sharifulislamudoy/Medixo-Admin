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
  if (!data) return <p>{message || "Loading account…"}</p>;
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
