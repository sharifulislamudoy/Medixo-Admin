"use client";
// Bulk price rule: pick a rule → Preview (nothing saved) → Apply → can be undone.
// Examples: "all MEDICINE at 18% off MRP", "selected products: price 1% up".
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";

export type BulkTarget = { productIds: string[] } | { filter: Record<string, string> };
/** the three choices (kept small on purpose) */
type Choice = "offMrp" | "raise" | "lower";
const ACTION: Record<Choice, { mode: string; basis: string }> = {
  offMrp: { mode: "set", basis: "offMrp" },
  raise: { mode: "up", basis: "sellPrice" },
  lower: { mode: "down", basis: "sellPrice" },
};

type Preview = {
  description: string;
  total: number;
  change: number;
  same: number;
  up: number;
  down: number;
  capped: number;
  raised: number;
  minMargin: number | null;
  skipped: { reason: string; text: string; count: number }[];
  changes: {
    id: string;
    name: string;
    sku: string;
    brand: string | null;
    mrp: number;
    cost: number;
    oldPrice: number;
    newPrice: number;
    oldOffMrp: number | null;
    newOffMrp: number | null;
    oldMargin: number | null;
    newMargin: number | null;
    cappedAtMrp: boolean;
    raisedToMin: boolean;
  }[];
  skippedRows: { id: string; name: string; sku: string; mrp: number; cost: number; oldPrice: number; reason: string }[];
};

const taka = (n: number) => `৳${n.toFixed(2)}`;
const pc = (n: number | null) => (n == null ? "—" : `${n.toFixed(2)}%`);

/** What the rule does, in plain words (shown before preview) */
function explain(c: Choice, v: string) {
  const n = Number(v || 0);
  if (c === "offMrp") return `Sell price = MRP − ${v || "X"}%. Example: MRP ৳100 → ৳${(100 - n).toFixed(2)}.`;
  if (c === "raise") return `Every price goes up ${v || "X"}%. Example: ৳100 → ৳${(100 + n).toFixed(2)}.`;
  return `Every price goes down ${v || "X"}%. Example: ৳100 → ৳${(100 - n).toFixed(2)}.`;
}

export default function BulkPriceModal({
  isOpen,
  onClose,
  target,
  targetLabel,
  onDone,
}: {
  isOpen: boolean;
  onClose: () => void;
  target: BulkTarget | null;
  targetLabel: string;
  onDone: () => void;
}) {
  const [choice, setChoice] = useState<Choice>("offMrp");
  const [value, setValue] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSkipped, setShowSkipped] = useState(false);

  // any change in the rule → preview again before applying
  const targetKey = JSON.stringify(target);
  useEffect(() => setPreview(null), [choice, value, targetKey]);
  useEffect(() => {
    if (!isOpen) {
      setPreview(null);
      setShowSkipped(false);
    }
  }, [isOpen]);

  if (!isOpen || !target) return null;
  const body = () => JSON.stringify({ ...target, action: { ...ACTION[choice], value: Number(value) } });

  const runPreview = async () => {
    if (value.trim() === "") return toast.error("Enter a percentage");
    setBusy(true);
    const r = await fetch("/api/admin/pricing/bulk/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: body() });
    setBusy(false);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not preview");
    setPreview(d);
  };

  const apply = async () => {
    if (!preview?.change) return;
    if (!confirm(`Change the sell price of ${preview.change} product(s)?\n\n${preview.description}\n\nYou can undo it from Pricing → Bulk changes.`)) return;
    setBusy(true);
    const r = await fetch("/api/admin/pricing/bulk/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: body() });
    setBusy(false);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not apply");
    toast(
      (t) => (
        <span className="flex items-center gap-3 text-sm">
          {d.changed} price(s) changed.
          <button
            className="rounded bg-gray-800 px-2 py-1 text-white"
            onClick={async () => {
              toast.dismiss(t.id);
              const u = await fetch(`/api/admin/pricing/bulk/${d.batchId}/undo`, { method: "POST" });
              const ud = await u.json().catch(() => ({}));
              if (!u.ok) return toast.error(ud.message || "Could not undo");
              toast.success(`Undone: ${ud.reverted} price(s) put back`);
              onDone();
            }}
          >
            Undo
          </button>
        </span>
      ),
      { duration: 12000 },
    );
    onDone();
    onClose();
  };

  const sel = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="my-8 w-full max-w-5xl rounded-xl bg-white p-4 sm:p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-800">Bulk price change</h2>
            <p className="mt-1 text-sm text-gray-600">
              Applies to: <span className="font-medium text-gray-800">{targetLabel}</span>
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700" aria-label="Close">
            <X />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {([
            ["offMrp", "Discount from MRP"],
            ["raise", "Raise prices"],
            ["lower", "Lower prices"],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setChoice(k)}
              className={`rounded-lg border px-4 py-2 text-sm font-medium ${choice === k ? "border-[#0F9D8F] bg-[#0F9D8F]/10 text-[#0b7268]" : "border-gray-300 text-gray-700 hover:bg-gray-50"}`}
            >
              {label}
            </button>
          ))}
          <input
            type="number"
            step="0.01"
            min="0"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runPreview()}
            className={`${sel} ml-2 w-24`}
            placeholder={choice === "offMrp" ? "18" : "1"}
          />
          <span className="text-sm text-gray-600">%</span>
          <button onClick={runPreview} disabled={busy} className="ml-2 rounded-lg bg-[#156A98] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy && !preview ? "Checking…" : "Preview"}
          </button>
        </div>
        <p className="mt-2 text-sm text-gray-600">{explain(choice, value)}</p>
        <p className="mt-1 text-xs text-gray-500">
          Always: never above MRP, never under cost + minimum profit (raised to it instead). Products that cannot reach the minimum under MRP are left alone. Orders already placed keep their price.
        </p>

        {preview && (
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-[#0F9D8F]/15 px-3 py-1 font-medium text-[#0b7268]">
                {preview.change} will change ({preview.down} down, {preview.up} up)
              </span>
              {preview.same > 0 && <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-700">{preview.same} already at that price</span>}
              {preview.skipped.map((s) => (
                <span key={s.reason} className="rounded-full bg-gray-200 px-3 py-1 text-gray-800">
                  {s.count} skipped: {s.text}
                </span>
              ))}
              {preview.capped > 0 && <span className="rounded-full bg-sky-100 px-3 py-1 text-sky-800">{preview.capped} kept at MRP</span>}
              {preview.raised > 0 && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                  {preview.raised} raised to the {preview.minMargin}% minimum profit
                </span>
              )}
            </div>

            {preview.changes.length > 0 && (
              <div className="max-h-[45vh] overflow-auto rounded-lg border">
                <ResponsiveTable className="w-full min-w-[820px] text-sm">
                  <thead className="sticky top-0 bg-gray-50">
                    <tr className="text-left text-xs uppercase text-gray-600">
                      {["Product", "MRP", "Cost", "Price now", "New price", "Off MRP", "Profit on cost", ""].map((h) => (
                        <th key={h} className="px-3 py-2">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y text-gray-700">
                    {preview.changes.map((c) => (
                      <tr key={c.id} className={c.raisedToMin ? "bg-amber-50/60" : ""}>
                        <td className="px-3 py-1.5">
                          <div className="font-medium text-gray-900">{c.name}</div>
                          <div className="text-xs text-gray-500">{c.sku} · {c.brand ?? "—"}</div>
                        </td>
                        <td className="px-3 py-1.5">{c.mrp > 0 ? taka(c.mrp) : "—"}</td>
                        <td className="px-3 py-1.5">{c.cost > 0 ? taka(c.cost) : "—"}</td>
                        <td className="px-3 py-1.5">{c.oldPrice > 0 ? taka(c.oldPrice) : "—"}</td>
                        <td className={`px-3 py-1.5 font-semibold ${c.newPrice > c.oldPrice ? "text-red-600" : "text-green-700"}`}>{taka(c.newPrice)}</td>
                        <td className="px-3 py-1.5 text-xs">{pc(c.oldOffMrp)} → <span className="font-medium">{pc(c.newOffMrp)}</span></td>
                        <td className="px-3 py-1.5 text-xs">{pc(c.oldMargin)} → <span className="font-medium">{pc(c.newMargin)}</span></td>
                        <td className="px-3 py-1.5 text-xs text-gray-500">
                          {c.cappedAtMrp && "kept at MRP"}
                          {c.raisedToMin && "raised to minimum"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </ResponsiveTable>
                {preview.change > preview.changes.length && (
                  <p className="border-t px-3 py-2 text-xs text-gray-500">Showing the first {preview.changes.length} of {preview.change}.</p>
                )}
              </div>
            )}

            {preview.skippedRows.length > 0 && (
              <div>
                <button onClick={() => setShowSkipped(!showSkipped)} className="text-sm text-[#156A98] underline">
                  {showSkipped ? "Hide" : "Show"} skipped products
                </button>
                {showSkipped && (
                  <ul className="mt-2 max-h-40 overflow-auto rounded-lg border p-2 text-sm text-gray-700">
                    {preview.skippedRows.map((s) => (
                      <li key={s.id}>
                        {s.name} <span className="text-gray-500">({s.sku})</span> — {s.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 border-t pt-4">
              <button onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
                Cancel
              </button>
              <button
                onClick={apply}
                disabled={busy || preview.change === 0}
                className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? "Saving…" : preview.change === 0 ? "Nothing to change" : `Apply to ${preview.change} product(s)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
