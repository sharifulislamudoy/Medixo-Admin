"use client";
// Admin > Delivery Boys: what each delivery man earned in a month.
// Total = base salary + threshold bonus; threshold bonus = delivery % × what he delivered above his target.
// The API works everything out (backend src/lib/rider-pay.ts); this page only shows it and
// edits what goes in: delivery code, target, base salary and %.
import { useCallback, useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import { tk } from "@/components/admin/ReceivePayment";

type Row = {
  userId: string;
  name: string;
  vehicle: string | null;
  deliveryCodeId: string | null;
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

type Code = { id: string; code: string; users: { id: string; name: string }[] };
type Field = "code" | "target" | "base" | "percent";

const monthName = (key: string) => new Date(key + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const HEAD = "px-2 py-3 first:pl-4";

export default function AdminDeliveryBoyPage() {
  // the current month in Dhaka
  const [month, setMonth] = useState(() => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 7));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<{ row: Row; field: Field } | null>(null);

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
          <p className="text-sm text-gray-500">Base salary, plus a percentage of everything delivered above the monthly target. Press Edit to change the code, target, base salary or %.</p>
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
        <table className="w-full min-w-[1040px]">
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
              <th className={HEAD}><span className="sr-only">Edit</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-sm text-gray-700">
            {!rows ? (
              <tr><td colSpan={10} className="py-12 text-center text-gray-500">{error ? "—" : "Loading…"}</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={10} className="py-12 text-center text-gray-500">No delivery boys yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.userId} className="hover:bg-gray-50">
                  <td className="py-3 pl-4 pr-2 font-medium text-gray-900">{r.name}</td>
                  <td className="whitespace-nowrap px-2 py-3"><EditCell label={`Edit delivery code of ${r.name}`} onClick={() => setEdit({ row: r, field: "code" })}>{r.deliveryCode ?? "No code"}</EditCell></td>
                  <td className="px-2 py-3 capitalize">{r.vehicle?.toLowerCase() || "—"}</td>
                  <td className="whitespace-nowrap px-2 py-3 text-right"><EditCell label={`Edit target of ${r.name}`} onClick={() => setEdit({ row: r, field: "target" })}>{tk(r.target)}</EditCell></td>
                  <td className="whitespace-nowrap px-2 py-3 text-right">
                    <div className="font-medium text-gray-900">{r.deliveryCount}</div>
                    <div className="text-xs text-gray-500">{tk(r.totalDeliveredValue)} delivered</div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-3 text-right"><EditCell label={`Edit base salary of ${r.name}`} onClick={() => setEdit({ row: r, field: "base" })}>{tk(r.baseSalary)}</EditCell></td>
                  <td className="whitespace-nowrap px-2 py-3 text-right"><EditCell label={`Edit delivery percentage of ${r.name}`} onClick={() => setEdit({ row: r, field: "percent" })}>{r.percent}%</EditCell></td>
                  <td className="whitespace-nowrap px-2 py-3 text-right">
                    <div>{tk(r.thresholdBonus)}</div>
                    <div className="text-xs text-gray-500">{r.aboveTarget > 0 ? `on ${tk(r.aboveTarget)} above target` : "target not passed"}</div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-3 text-right text-base font-bold text-[#0F9D8F]">{tk(r.totalEarnings)}</td>
                  <td className="py-3 pl-2 pr-4 text-right">
                    <button onClick={() => setEdit({ row: r, field: "code" })} aria-label={`Edit ${r.name}`} className="rounded-lg border border-[#156A98] px-3 py-1.5 text-sm font-medium text-[#156A98] hover:bg-[#156A98] hover:text-white">Edit</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={!!edit} onClose={() => setEdit(null)}>
        {edit && <PayForm key={edit.row.userId} row={edit.row} focus={edit.field} month={month} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void load(); }} />}
      </Modal>
    </div>
  );
}

function EditCell({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className="inline-flex items-center gap-1.5 font-medium text-[#156A98] hover:underline">
      {children} <Pencil size={13} />
    </button>
  );
}

async function put(url: string, body: unknown) {
  const r = await fetch(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || "Could not save");
}

function PayForm({ row, focus, month, onClose, onSaved }: { row: Row; focus: Field; month: string; onClose: () => void; onSaved: () => void }) {
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [codeId, setCodeId] = useState(row.deliveryCodeId ?? "");
  const [target, setTarget] = useState(String(row.target));
  const [baseSalary, setBaseSalary] = useState(String(row.baseSalary));
  const [percent, setPercent] = useState(String(row.percent));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const c = new AbortController();
    fetch("/api/admin/delivery/delivery-codes", { cache: "no-store", signal: c.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setCodes)
      .catch(() => { if (!c.signal.aborted) toast.error("Could not load delivery codes"); });
    return () => c.abort();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      // the code first: it is the one that can be refused (someone else has it), and then nothing is saved
      if (codeId !== (row.deliveryCodeId ?? "")) await put(`/api/admin/users/${row.userId}/delivery-code`, { deliveryCodeId: codeId || null });
      // month settings only when one changed, so a new code alone does not start a new month setting
      if (Number(target) !== row.target || Number(baseSalary) !== row.baseSalary || Number(percent) !== row.percent)
        await put("/api/admin/delivery-boy/earnings", { riderId: row.userId, month, target: Number(target), percent: Number(percent), baseSalary: Number(baseSalary) });
      toast.success("Saved");
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };
  const field = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 outline-none focus:border-[#0F9D8F]";
  const label = "block text-left text-sm font-medium text-gray-700";
  return (
    <form onSubmit={save} className="space-y-4 text-left">
      <h2 className="text-xl font-bold text-gray-800">{row.name}</h2>
      <label className={label}>
        Delivery code
        <select autoFocus={focus === "code"} value={codeId} onChange={(e) => setCodeId(e.target.value)} className={field}>
          <option value="">No code</option>
          {/* until the list arrives, his own code still shows */}
          {!codes && row.deliveryCodeId && <option value={row.deliveryCodeId}>{row.deliveryCode}</option>}
          {codes?.map((c) => {
            const other = c.users.find((u) => u.id !== row.userId);
            return <option key={c.id} value={c.id} disabled={!!other}>{c.code}{other ? ` (with ${other.name})` : ""}</option>;
          })}
        </select>
        <span className="mt-1 block text-xs font-normal text-gray-500">Changes right away. Unfinished deliveries stay with the code; finished ones stay in this person&apos;s earnings.</span>
      </label>
      <div className="grid gap-4 border-t border-gray-200 pt-4 sm:grid-cols-2">
        <label className={label}>
          Monthly target (৳)
          <input type="number" min={0} step="0.01" required autoFocus={focus === "target"} value={target} onChange={(e) => setTarget(e.target.value)} className={field} />
        </label>
        <label className={label}>
          Base salary (৳ a month)
          <input type="number" min={0} step="0.01" required autoFocus={focus === "base"} value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} className={field} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Delivery % (on what is delivered above the target)
          <input type="number" min={0} max={100} step="0.001" required autoFocus={focus === "percent"} value={percent} onChange={(e) => setPercent(e.target.value)} className={field} />
        </label>
        <p className="text-xs text-gray-500 sm:col-span-2">Target, base salary and % count from {monthName(month)} until you change them again. Earlier months stay as they are.</p>
      </div>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">Cancel</button>
        <button disabled={busy} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
