"use client";
// Before pending orders move to PROCESSING: shops that may have ordered the same thing twice.
// One row per shop, its orders side by side, the doubtful products in red. For each shop:
//   Keep all          the shop meant it → merged as they are
//   Remove duplicates the earlier copy is cancelled ("Duplicate order", the shop sees why) and a repeated
//                     product stays only in the latest order
// When no shop is left, processing goes on by itself.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useState } from "react";
import { AlertTriangle, Check, Copy, MapPin, Phone, Store, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { dayText, slotName, type Run, type Slot } from "@/lib/delivery-slot";

type Flag = "DUPLICATE_ORDER" | "SAME_QTY" | "REPEATED" | null;
export type ReviewGroup = {
  userId: string;
  customer: { shop: string | null; name: string; phone: string; address: string };
  issues: { duplicateOrders: number; repeatedProducts: number };
  orders: {
    id: string;
    invoiceNo: string;
    orderDate: string;
    deliveryDate?: string;
    deliverySlot?: Slot | null;
    status: string;
    total: number;
    duplicateOf: string | null;
    lines: { productId: string; name: string; quantity: number; price: number; flag: Flag }[];
  }[];
};

const when = (d: string) =>
  new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });
const FLAG: Record<Exclude<Flag, null>, string> = { DUPLICATE_ORDER: "Same order", SAME_QTY: "Same product, same qty", REPEATED: "Same product again" };

export default function DuplicateReview({
  cutoff,
  groups: initial,
  run,
  onClose,
  onDone,
}: {
  cutoff: string;
  groups: ReviewGroup[];
  /** Buying: only this delivery is being checked */
  run?: Run | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [groups, setGroups] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  const answer = async (g: ReviewGroup, action: "KEEP" | "REMOVE_DUPLICATES") => {
    setBusy(g.orders[0].id + action);
    try {
      const r = await fetch("/api/admin/process-orders-by-time/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cutoff, userId: g.userId, orderId: g.orders[0].id, action, ...run }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not save");
      const who = g.customer.shop || g.customer.name;
      if (action === "KEEP") toast.success(`${who}: all orders kept`);
      else toast.success(`${who}: ${[d.cancelled.length && `cancelled #${d.cancelled.join(", #")}`, d.changed.length && `fixed #${d.changed.join(", #")}`].filter(Boolean).join(" · ") || "done"}`);
      setGroups(d.review);
      if (!d.review.length) onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
      <div className="my-6 w-full max-w-6xl rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-2xl border-b bg-white px-6 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-xl font-bold text-gray-800">
              <AlertTriangle className="text-amber-500" /> Check possible duplicate orders
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              {groups.length} shop{groups.length === 1 ? "" : "s"} to check. Nothing moves to Processing until every shop is answered. Red = the doubtful products.
            </p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="divide-y">
          {groups.map((g, idx) => (
            <div key={g.orders[0].id} className="px-6 py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-700">{idx + 1}</span>
                  <div className="space-y-0.5 text-sm text-gray-700">
                    <div className="flex items-center gap-1.5 text-base font-semibold text-gray-900">
                      <Store size={16} /> {g.customer.shop || g.customer.name}
                    </div>
                    {g.customer.shop && <div>{g.customer.name}</div>}
                    <a href={`tel:${g.customer.phone}`} className="flex items-center gap-1.5 text-[#156A98] hover:underline">
                      <Phone size={14} /> {g.customer.phone}
                    </a>
                    <div className="flex items-start gap-1.5 text-gray-500">
                      <MapPin size={14} className="mt-0.5 shrink-0" /> {g.customer.address}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {g.issues.duplicateOrders > 0 && (
                    <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                      {g.issues.duplicateOrders} duplicate order{g.issues.duplicateOrders === 1 ? "" : "s"}
                    </span>
                  )}
                  {g.issues.repeatedProducts > 0 && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                      {g.issues.repeatedProducts} product{g.issues.repeatedProducts === 1 ? "" : "s"} ordered again
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {g.orders.map((o) => (
                  <div key={o.id} className={`rounded-xl border p-3 ${o.duplicateOf ? "border-red-300 bg-red-50/40" : "border-gray-200"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-gray-900">#{o.invoiceNo}</div>
                        <div className="text-xs text-gray-500">
                          {when(o.orderDate)} · {o.status}
                          {o.deliverySlot && o.deliveryDate && <> · {slotName(o.deliverySlot)} delivery {dayText(o.deliveryDate)}</>}
                        </div>
                      </div>
                      <div className="text-right font-semibold text-gray-900">৳{o.total.toLocaleString("en-IN")}</div>
                    </div>
                    {o.duplicateOf && (
                      <div className="mt-2 flex items-center gap-1.5 rounded-md bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">
                        <Copy size={13} /> Exactly the same as #{o.duplicateOf}
                      </div>
                    )}
                    <ResponsiveTable className="mt-2 w-full text-sm">
                      <tbody>
                        {o.lines.map((l, i) => (
                          <tr key={i} className={l.flag ? "bg-red-50 text-red-800" : "text-gray-700"}>
                            <td className="py-1 pl-1 pr-2">
                              {l.name}
                              {l.flag && <div className="text-[11px] font-semibold uppercase tracking-wide text-red-600">{FLAG[l.flag]}</div>}
                            </td>
                            <td className="whitespace-nowrap py-1 pr-1 text-right font-medium">× {l.quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </ResponsiveTable>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                <p className="mr-auto text-xs text-gray-500">
                  Remove duplicates: the earlier copy is cancelled (the shop sees &quot;Duplicate order&quot;), a repeated product stays only in the latest order.
                </p>
                <button
                  onClick={() => answer(g, "REMOVE_DUPLICATES")}
                  disabled={!!busy}
                  className="flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={16} /> {busy === g.orders[0].id + "REMOVE_DUPLICATES" ? "Removing…" : "Remove duplicates"}
                </button>
                <button
                  onClick={() => answer(g, "KEEP")}
                  disabled={!!busy}
                  className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Check size={16} /> {busy === g.orders[0].id + "KEEP" ? "Saving…" : "Approve: keep all"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
