"use client";
// Admin > Delivery Boys: what each delivery man earned in a month.
// Total = base salary + threshold bonus; threshold bonus = delivery % × what he delivered above his target.
// The API works everything out (backend src/lib/rider-pay.ts); this page only shows it and edits target and %.
import { useCallback, useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import { tk } from "@/components/admin/ReceivePayment";

type Row = {
  userId: string;
  name: string;
  vehicle: string | null;
  deliveryCode: string | null;
  target: number;
  percent: number;
  totalDeliveredValue: number;
  aboveTarget: number;
  deliveryCount: number;
  baseSalary: number;
  thresholdBonus: number;
  totalEarnings: number;
};

const monthName = (key: string) => new Date(key + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const HEAD = "px-3 py-3";

export default function AdminDeliveryBoyPage() {
  // the current month in Dhaka
  const [month, setMonth] = useState(() => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 7));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<Row | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError("");
    try {
      const r = await fetch(`/api/admin/delivery-boy/earnings?month=${month}`, { cache: "no-store", signal });
      if (!r.ok) throw new Error();
      const data = await r.json();
      setRows(data.results);
    } catch {
      if (!signal?.aborted) setError("Could not load earnings. Refresh the page to try again.");
    }
  }, [month]);
  useEffect(() => {
    const c = new AbortController();
    setRows(null);
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  const payout = (rows ?? []).reduce((s, r) => s + Math.round(r.totalEarnings * 100), 0) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Delivery Boy Earnings</h1>
          <p className="text-sm text-gray-500">Base salary, plus a percentage of everything delivered above the monthly target.</p>
        </div>
        <label className="flex items-center gap-3 font-medium text-gray-700">
          Month
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 font-normal text-gray-800 outline-none focus:border-[#0F9D8F]"
          />
        </label>
      </div>

      <div className="rounded-xl bg-white p-5 shadow">
        <p className="text-sm text-gray-500">Total payout for {monthName(month)}</p>
        <p className="mt-1 text-3xl font-bold text-[#0F9D8F]">{rows ? tk(payout) : "…"}</p>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full min-w-[1000px]">
          <thead className="border-b border-gray-200 bg-gray-50">
            <tr className="text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              <th className={HEAD}>Delivery boy</th>
              <th className={HEAD}>Delivery code</th>
              <th className={HEAD}>Vehicle</th>
              <th className={`${HEAD} text-right`}>Target</th>
              <th className={`${HEAD} text-right`}>Delivery count</th>
              <th className={`${HEAD} text-right`}>Base salary</th>
              <th className={`${HEAD} text-right`}>Delivery %</th>
              <th className={`${HEAD} text-right`}>Threshold bonus</th>
              <th className={`${HEAD} text-right`}>Total earning</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-sm text-gray-700">
            {!rows ? (
              <tr><td colSpan={9} className="py-12 text-center text-gray-500">{error ? "—" : "Loading…"}</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} className="py-12 text-center text-gray-500">No delivery boys yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.userId} className="hover:bg-gray-50">
                  <td className="px-3 py-3 font-medium text-gray-900">{r.name}</td>
                  <td className="px-3 py-3">{r.deliveryCode ?? "—"}</td>
                  <td className="px-3 py-3 capitalize">{r.vehicle?.toLowerCase() || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <button onClick={() => setEdit(r)} className="inline-flex items-center gap-1.5 font-medium text-[#156A98] hover:underline" aria-label={`Edit target and percentage of ${r.name}`}>
                      {tk(r.target)} <Pencil size={13} />
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <div className="font-medium text-gray-900">{r.deliveryCount}</div>
                    <div className="text-xs text-gray-500">{tk(r.totalDeliveredValue)} delivered</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">{tk(r.baseSalary)}</td>
                  <td className="px-3 py-3 text-right">{r.percent}%</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <div>{tk(r.thresholdBonus)}</div>
                    <div className="text-xs text-gray-500">{r.aboveTarget > 0 ? `on ${tk(r.aboveTarget)} above target` : "target not passed"}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-base font-bold text-[#0F9D8F]">{tk(r.totalEarnings)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={!!edit} onClose={() => setEdit(null)}>
        {edit && <PayForm key={edit.userId} row={edit} month={month} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void load(); }} />}
      </Modal>
    </div>
  );
}

function PayForm({ row, month, onClose, onSaved }: { row: Row; month: string; onClose: () => void; onSaved: () => void }) {
  const [target, setTarget] = useState(String(row.target));
  const [percent, setPercent] = useState(String(row.percent));
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch("/api/admin/delivery-boy/earnings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ riderId: row.userId, month, target: Number(target), percent: Number(percent) }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || "Could not save");
      toast.success("Target saved");
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };
  const field = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800 outline-none focus:border-[#0F9D8F]";
  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-800">{row.name}</h2>
        <p className="text-sm text-gray-500">Counts from {monthName(month)} until you change it again. Earlier months stay as they are.</p>
      </div>
      <label className="block text-sm font-medium text-gray-700">
        Monthly target (৳)
        <input type="number" min={0} step="0.01" required autoFocus value={target} onChange={(e) => setTarget(e.target.value)} className={field} />
      </label>
      <label className="block text-sm font-medium text-gray-700">
        Delivery percentage (on what is delivered above the target)
        <input type="number" min={0} max={100} step="0.001" required value={percent} onChange={(e) => setPercent(e.target.value)} className={field} />
      </label>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">Cancel</button>
        <button disabled={busy} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
