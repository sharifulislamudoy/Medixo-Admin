"use client";
// Admin > Buying history: every buying list (old procurements too), newest first.
// Open one to see who supplied what at what rate, receive goods, exchanges and boxes that did not come.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { dayText, slotName, type Slot } from "@/lib/delivery-slot";

type Row = {
  id: string;
  prNumber: string;
  state: "DRAFT" | "OPEN" | "CLOSED";
  deliverySlot: Slot | null;
  deliveryDay: string | null;
  createdAt: string;
  opensAt: string | null;
  closedAt: string | null;
  products: number;
  suppliers: number;
  needed: number;
  bought: number;
  notCovered: number;
  boughtValue: number;
  received: number;
  receivedValue: number;
  short: number;
  coming: number;
  openExchanges: number;
};
const money = (n: number) => "৳" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d: Date) => d.toISOString().slice(0, 10);
const presets = [
  { key: "7", label: "Last 7 days", days: 7 },
  { key: "30", label: "Last 30 days", days: 30 },
  { key: "90", label: "Last 90 days", days: 90 },
  { key: "all", label: "All", days: 0 },
];

export default function BuyingHistoryPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [preset, setPreset] = useState("30");
  const [comingOnly, setComingOnly] = useState(false);

  useEffect(() => {
    const p = presets.find((x) => x.key === preset)!;
    const q = p.days ? `?from=${day(new Date(Date.now() - p.days * 86400000))}` : "";
    setRows(null);
    fetch("/api/admin/buying/history" + q, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setRows(Array.isArray(d) ? d : []));
  }, [preset]);

  const shown = useMemo(() => (rows ?? []).filter((r) => !comingOnly || r.coming > 0 || r.openExchanges > 0), [rows, comingOnly]);
  const total = (k: keyof Row) => shown.reduce((s, r) => s + (r[k] as number), 0);

  return (
    <div className="space-y-5 xl:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard/admin/buying" className="mb-1 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
            <ArrowLeft size={16} /> Buying
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-800">
            <History className="text-[#0F9D8F]" /> Buying history
          </h1>
          <p className="text-sm text-gray-500">Every list ever opened, kept for good. Open one to receive goods, exchange, or mark boxes that will not come.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-gray-100 p-0.5 text-sm">
            {presets.map((p) => (
              <button
                key={p.key}
                onClick={() => setPreset(p.key)}
                className={`rounded-md px-3 py-1.5 ${preset === p.key ? "bg-white font-medium text-[#0F9D8F] shadow-sm" : "text-gray-600"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={comingOnly} onChange={(e) => setComingOnly(e.target.checked)} /> Only with boxes still coming
          </label>
        </div>
      </div>

      {rows && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: "Lists", value: shown.length },
            { label: "Bought (given to suppliers)", value: money(total("boughtValue")) },
            { label: "Received", value: money(total("receivedValue")) },
            { label: "Boxes still coming", value: total("coming") },
            { label: "Boxes that did not come", value: total("short") },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-lg font-semibold text-gray-800">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <ResponsiveTable className="w-full min-w-[1000px] text-sm">
          <thead className="border-b bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">List</th>
              <th className="px-4 py-3 text-right">Products</th>
              <th className="px-4 py-3 text-right">Suppliers</th>
              <th className="px-4 py-3 text-right" title="Boxes given to suppliers / boxes we needed">Bought</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3 text-right">Received</th>
              <th className="px-4 py-3 text-right">Coming</th>
              <th className="px-4 py-3 text-right" title="Boxes a supplier did not bring">Short</th>
              <th className="px-4 py-3">Exchanges</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-gray-700">
            {!rows && (
              <tr>
                <td colSpan={10} className="py-10 text-center text-gray-500">Loading…</td>
              </tr>
            )}
            {rows && !shown.length && (
              <tr>
                <td colSpan={10} className="py-10 text-center text-gray-500">No buying lists in this period.</td>
              </tr>
            )}
            {shown.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50/70">
                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                  {new Date(r.opensAt ?? r.createdAt).toLocaleString()}
                  {r.closedAt && <span className="block text-xs text-gray-400">closed {new Date(r.closedAt).toLocaleTimeString()}</span>}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/admin/procurement/${r.id}`} className="whitespace-nowrap font-medium text-[#156A98] hover:underline">
                    {r.prNumber.length > 24 ? r.prNumber.slice(0, 24) + "…" : r.prNumber}
                  </Link>
                  {r.state !== "CLOSED" && (
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${r.state === "OPEN" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                      {r.state === "OPEN" ? "Open" : "Preparing"}
                    </span>
                  )}
                  {r.deliveryDay && <span className="block text-xs text-gray-500">{slotName(r.deliverySlot)} delivery, {dayText(r.deliveryDay)}</span>}
                </td>
                <td className="px-4 py-3 text-right">{r.products}</td>
                <td className="px-4 py-3 text-right">{r.suppliers}</td>
                <td className="px-4 py-3 text-right">
                  {r.bought}
                  <span className="text-gray-400"> / {r.needed}</span>
                </td>
                <td className="px-4 py-3 text-right font-medium text-gray-800">{money(r.boughtValue)}</td>
                <td className="px-4 py-3 text-right">{r.received}</td>
                <td className={`px-4 py-3 text-right ${r.coming ? "font-semibold text-amber-700" : "text-gray-400"}`}>{r.coming || "—"}</td>
                <td className={`px-4 py-3 text-right ${r.short ? "font-semibold text-red-600" : "text-gray-400"}`}>{r.short || "—"}</td>
                <td className="px-4 py-3 text-xs">{r.openExchanges ? <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">{r.openExchanges} open</span> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>
    </div>
  );
}
