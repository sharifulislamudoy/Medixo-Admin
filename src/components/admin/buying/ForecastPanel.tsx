"use client";
// Buying > Forecasts: boxes suppliers can give ON TOP of what we need.
// Accept (all or part) → an extra line on that supplier's invoice; Reject → "not needed this time".
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, X } from "lucide-react";

type Forecast = {
  id: string;
  vendorName: string;
  quantity: number;
  rate: number;
  percentOffMrp: number | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  acceptedQuantity: number;
  createdAt: string;
  product: string;
  company: string | null;
  unit: string;
  need: number;
  mrp: number | null;
  maxRate: number | null;
};
const tk = (n: number | null) => (n == null ? "—" : "৳" + n.toFixed(2));

export default function ForecastPanel({ listId, version, onChange }: { listId: string; version: number; onChange: () => void }) {
  const [rows, setRows] = useState<Forecast[] | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/buying/forecasts?listId=${encodeURIComponent(listId)}`, { cache: "no-store" });
    if (r.ok) setRows(await r.json());
  }, [listId]);
  useEffect(() => {
    void load();
  }, [load, version]);

  const decide = async (f: Forecast, action: "accept" | "reject") => {
    setBusy(f.id);
    try {
      const body = action === "accept" ? { quantity: Number(qty[f.id] ?? f.quantity) } : {};
      const r = await fetch(`/api/admin/buying/forecasts/${f.id}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Could not save");
      toast.success(action === "accept" ? `Accepted ${d.accepted} from ${f.vendorName}` : "Rejected");
      await load();
      onChange();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(null);
    }
  };

  if (!rows) return <p className="py-8 text-center text-sm text-gray-500">Loading forecasts…</p>;
  if (!rows.length)
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
        No forecasts yet. Suppliers can offer extra boxes (more than we need) from their page.
      </div>
    );

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
      <ResponsiveTable className="w-full min-w-[900px] text-sm">
        <thead className="border-b bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-3 py-3">Product</th>
            <th className="px-3 py-3">Supplier</th>
            <th className="px-3 py-3 text-right">We need</th>
            <th className="px-3 py-3 text-right">Extra offered</th>
            <th className="px-3 py-3 text-right">Rate</th>
            <th className="px-3 py-3 text-right">% off MRP</th>
            <th className="px-3 py-3">Decision</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-700">
          {rows.map((f) => (
            <tr key={f.id} className={f.status === "PENDING" ? "" : "bg-gray-50/60"}>
              <td className="px-3 py-2.5">
                <p className="font-medium text-gray-800">{f.product}</p>
                <p className="text-xs text-gray-500">{f.company ?? "—"}</p>
              </td>
              <td className="px-3 py-2.5 font-medium">{f.vendorName}</td>
              <td className="px-3 py-2.5 text-right">
                {f.need} {f.unit}
              </td>
              <td className="px-3 py-2.5 text-right font-semibold">{f.quantity}</td>
              <td className={`px-3 py-2.5 text-right ${f.maxRate != null && f.rate > f.maxRate ? "text-amber-700" : ""}`} title={f.maxRate != null ? `Our max rate ${tk(f.maxRate)}` : ""}>
                {tk(f.rate)}
              </td>
              <td className="px-3 py-2.5 text-right">{f.percentOffMrp == null ? "—" : f.percentOffMrp.toFixed(2) + "%"}</td>
              <td className="px-3 py-2.5">
                {f.status === "PENDING" ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={f.quantity}
                      value={qty[f.id] ?? String(f.quantity)}
                      onChange={(e) => setQty((q) => ({ ...q, [f.id]: e.target.value }))}
                      className="w-16 rounded-lg border border-gray-300 px-2 py-1 text-sm"
                      aria-label="Accept how many"
                    />
                    <button disabled={busy === f.id} onClick={() => decide(f, "accept")} className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-50">
                      <Check size={14} /> Accept
                    </button>
                    <button disabled={busy === f.id} onClick={() => decide(f, "reject")} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50">
                      <X size={14} /> Reject
                    </button>
                  </div>
                ) : f.status === "ACCEPTED" ? (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Accepted {f.acceptedQuantity}</span>
                ) : (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">Rejected</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </ResponsiveTable>
    </div>
  );
}
