"use client";
// One shop's money statement (khata): every delivered invoice (+) and every payment (−) with who took it,
// newest first, with the balance after each line. The top balance = the shop's due now.
import { useEffect, useState } from "react";
import { Receipt, Wallet } from "lucide-react";

type Entry = {
  at: string;
  kind: "INVOICE" | "PAYMENT";
  title: string;
  by: string | null;
  invoiceNo: string | null;
  note: string | null;
  amount: number;
  balance: number;
  method?: string;
};
type Ledger = { entries: Entry[]; totals: { billed: number; paid: number; due: number } };

const tk = (n: number) => `৳${n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const when = (d: string) =>
  new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });

/** url: admin "/api/admin/dues/<userId>/ledger" · reload: change it to load again (after a payment) */
export default function MoneyStatement({ url, reload }: { url: string; reload?: unknown }) {
  const [data, setData] = useState<Ledger | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    setData(null);
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => setData({ entries: [], totals: { billed: 0, paid: 0, due: 0 } }));
  }, [url, reload]);

  if (!data) return <div className="h-32 animate-pulse rounded-lg bg-gray-100" />;
  const list = [...data.entries].reverse();
  const shown = all ? list : list.slice(0, 15);
  return (
    <div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-gray-50 p-2">
          <div className="text-gray-500">Delivered</div>
          <div className="font-semibold text-gray-900">{tk(data.totals.billed)}</div>
        </div>
        <div className="rounded-lg bg-emerald-50 p-2">
          <div className="text-emerald-700">Paid</div>
          <div className="font-semibold text-emerald-800">{tk(data.totals.paid)}</div>
        </div>
        <div className={`rounded-lg p-2 ${data.totals.due > 0 ? "bg-amber-50" : "bg-gray-50"}`}>
          <div className={data.totals.due > 0 ? "text-amber-700" : "text-gray-500"}>{data.totals.due < 0 ? "Advance" : "Due now"}</div>
          <div className={`font-semibold ${data.totals.due > 0 ? "text-amber-800" : "text-gray-900"}`}>{tk(Math.abs(data.totals.due))}</div>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-gray-500">Nothing delivered or paid yet.</p>
      ) : (
        <ul className="divide-y text-sm">
          {shown.map((e, i) => (
            <li key={i} className="flex gap-2 py-2">
              <span className={`mt-0.5 shrink-0 ${e.kind === "INVOICE" ? "text-gray-400" : "text-emerald-600"}`}>
                {e.kind === "INVOICE" ? <Receipt size={15} /> : <Wallet size={15} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-gray-800">
                  {e.title}
                  {e.kind === "PAYMENT" && e.invoiceNo && <span className="font-normal text-gray-500"> · #{e.invoiceNo}</span>}
                </div>
                <div className="text-xs text-gray-500">
                  {when(e.at)}
                  {e.method && e.kind === "PAYMENT" ? ` · ${e.method}` : ""}
                  {e.by ? ` · ${e.by}` : ""}
                </div>
                {e.note && e.note !== "Collected at delivery" && <div className="text-xs text-gray-500">{e.note}</div>}
              </div>
              <div className="shrink-0 text-right">
                <div className={`font-semibold ${e.amount < 0 ? "text-emerald-700" : "text-gray-900"}`}>
                  {e.amount < 0 ? "− " : "+ "}
                  {tk(Math.abs(e.amount))}
                </div>
                <div className="text-xs text-gray-500">bal {tk(e.balance)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {list.length > 15 && (
        <button onClick={() => setAll(!all)} className="mt-2 w-full text-center text-sm text-[#156A98] hover:underline">
          {all ? "Show less" : `Show all ${list.length} lines`}
        </button>
      )}
    </div>
  );
}
