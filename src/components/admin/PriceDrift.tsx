"use client";
// Product prices changed while open orders (pending, processing, shipped) still carry the old sell price.
// The admin looks at each line and chooses: take the new price, or keep the old one (not asked again
// for that price). MRP comes from the product itself, so an MRP change needs no review.
//   <PriceDriftReview productIds={[id]} onClose=… />  after editing a product
//   <PriceDriftBanner />                               a reminder on Orders / Pricing while anything is waiting
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { AlertTriangle, Check, X } from "lucide-react";

type Line = {
  itemId: string;
  quantity: number;
  oldPrice: number;
  newPrice: number;
  difference: number;
  order: { id: string; invoiceNo: string; status: string; shop: string; phone: string };
  product: { id: string; name: string; mrp: number };
};

const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const url = (ids?: string[]) => `/api/admin/orders/price-drift${ids?.length ? `?productIds=${ids.join(",")}` : ""}`;

/** how many open-order lines have an old price (for these products, or all) */
export async function priceDriftCount(productIds?: string[]) {
  try {
    const r = await fetch(url(productIds), { cache: "no-store" });
    return r.ok ? ((await r.json()).count as number) : 0;
  } catch {
    return 0;
  }
}

export function PriceDriftReview({ productIds, onClose, onDone }: { productIds?: string[]; onClose: () => void; onDone?: () => void }) {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"" | "apply" | "keep">("");

  const load = useCallback(async () => {
    const r = await fetch(url(productIds), { cache: "no-store" });
    const d = r.ok ? await r.json() : { lines: [] };
    setLines(d.lines);
    setPicked(new Set(d.lines.map((l: Line) => l.itemId)));
  }, [productIds]);
  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const m = new Map<string, Line[]>();
    for (const l of lines ?? []) m.set(l.product.id, [...(m.get(l.product.id) ?? []), l]);
    return [...m.values()];
  }, [lines]);
  const diff = (lines ?? []).filter((l) => picked.has(l.itemId)).reduce((s, l) => s + l.difference, 0);

  const act = async (kind: "apply" | "keep") => {
    if (!picked.size) return toast.error("Tick at least one line");
    setBusy(kind);
    try {
      const r = await fetch(`/api/admin/orders/price-drift/${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemIds: [...picked] }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Could not save");
      toast.success(kind === "apply" ? `${d.updated} line${d.updated === 1 ? "" : "s"} updated in ${d.orders} order${d.orders === 1 ? "" : "s"}` : `Old price kept on ${d.kept} line${d.kept === 1 ? "" : "s"}`);
      onDone?.();
      const left = (lines ?? []).filter((l) => !picked.has(l.itemId));
      if (!left.length) onClose();
      else {
        setLines(left);
        setPicked(new Set(left.map((l) => l.itemId)));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy("");
    }
  };

  if (lines && !lines.length) {
    return null;
  }
  const body = (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-8 w-full max-w-4xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b px-6 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800">
              <AlertTriangle className="text-amber-500" size={20} /> Open orders with the old price
            </h3>
            <p className="mt-1 text-sm text-gray-600">These orders (pending, processing or shipped) were placed before the price changed. Choose which lines take the new price.</p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {!lines ? (
          <div className="m-6 h-32 animate-pulse rounded-lg bg-gray-100" />
        ) : (
          <div className="max-h-[60vh] overflow-y-auto px-6 py-4">
            {groups.map((g) => (
              <div key={g[0].product.id} className="mb-5">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-semibold text-gray-900">{g[0].product.name}</div>
                  <div className="text-sm text-gray-600">
                    new sell price <b className="text-gray-900">{tk(g[0].newPrice)}</b> · MRP {tk(g[0].product.mrp)}
                  </div>
                </div>
                <ResponsiveTable className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-gray-500">
                    <tr>
                      <th className="w-8 py-1"></th>
                      <th className="py-1">Invoice</th>
                      <th className="py-1">Shop</th>
                      <th className="py-1 text-right">Qty</th>
                      <th className="py-1 text-right">Old → new price</th>
                      <th className="py-1 text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {g.map((l) => (
                      <tr key={l.itemId} className="text-gray-700">
                        <td className="py-1.5">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#0F9D8F]"
                            checked={picked.has(l.itemId)}
                            onChange={() => {
                              const n = new Set(picked);
                              if (n.has(l.itemId)) n.delete(l.itemId);
                              else n.add(l.itemId);
                              setPicked(n);
                            }}
                          />
                        </td>
                        <td className="py-1.5">
                          #{l.order.invoiceNo} <span className="text-xs text-gray-500">{l.order.status}</span>
                        </td>
                        <td className="py-1.5">
                          {l.order.shop} <span className="text-xs text-gray-500">{l.order.phone}</span>
                        </td>
                        <td className="py-1.5 text-right">{l.quantity}</td>
                        <td className="py-1.5 text-right">
                          {tk(l.oldPrice)} → <b>{tk(l.newPrice)}</b>
                        </td>
                        <td className={`py-1.5 text-right font-medium ${l.difference > 0 ? "text-red-600" : "text-emerald-700"}`}>
                          {l.difference > 0 ? "+" : "−"}
                          {tk(Math.abs(l.difference))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </ResponsiveTable>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t px-6 py-4">
          <span className="mr-auto text-sm text-gray-600">
            {picked.size} line{picked.size === 1 ? "" : "s"} ticked · invoices change by {diff >= 0 ? "+" : "−"}
            {tk(Math.abs(diff))}
          </span>
          <button onClick={() => act("keep")} disabled={!!busy || !lines} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
            {busy === "keep" ? "Saving…" : "Keep old price"}
          </button>
          <button
            onClick={() => act("apply")}
            disabled={!!busy || !lines}
            className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Check size={16} /> {busy === "apply" ? "Updating…" : "OK: use the new price"}
          </button>
        </div>
      </div>
    </div>
  );
  return typeof document === "undefined" ? null : createPortal(body, document.body);
}

/** A reminder while any open order still has an old price */
export function PriceDriftBanner() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const refresh = useCallback(() => {
    priceDriftCount().then(setCount);
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  if (!count && !open) return null;
  return (
    <>
      {count > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle size={18} className="shrink-0 text-amber-600" />
          <span className="flex-1">
            <b>{count}</b> product line{count === 1 ? "" : "s"} in open orders still {count === 1 ? "has" : "have"} the old price (a product price changed).
          </span>
          <button onClick={() => setOpen(true)} className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700">
            Review
          </button>
        </div>
      )}
      {open && (
        <PriceDriftReview
          onClose={() => {
            setOpen(false);
            refresh();
          }}
          onDone={refresh}
        />
      )}
    </>
  );
}
