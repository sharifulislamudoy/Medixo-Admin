"use client";

import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Truck } from "lucide-react";
import toast from "react-hot-toast";
import DeliveryRunPicker from "@/components/admin/DeliveryRunPicker";
import { dayText, slotName, type Run } from "@/lib/delivery-slot";

type Skipped = { invoiceNo: string; customerName: string; customerShopName: string | null; customerPhone: string };
// an invoice below the minimum delivery amount (Admin > Settings)
type Small = {
  id: string;
  invoiceNo: string;
  total: number;
  shortBy: number;
  items: number;
  customer: { shop: string | null; name: string; phone: string; address: string; route: string | null };
};
type Choice = "SHIP" | "HOLD" | "CANCEL";
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

interface Props {
  processingCount: number;
}

export default function DispatchButton({ processingCount }: Props) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [skipped, setSkipped] = useState<Skipped[] | null>(null);
  // small invoices: what the admin chose for each (after calling the shop); null = not checked yet
  const [small, setSmall] = useState<{ min: number; list: Small[] } | null>(null);
  const [choice, setChoice] = useState<Record<string, Choice>>({});
  const [checking, setChecking] = useState(false);

  // the delivery to dispatch: a day + Morning or Evening
  const [run, setRun] = useState<Run | null>(null);
  const latest = useRef(0);

  const open = () => {
    setRun(null);
    setSmall(null);
    setShowConfirm(true);
  };

  // before anything ships: which invoices of this delivery are below the minimum delivery amount?
  const choose = async (next: Run | null) => {
    const turn = ++latest.current; // a slow answer for an earlier choice is ignored
    setRun(next);
    setSmall(null);
    setChoice({});
    setChecking(!!next);
    if (!next) return;
    try {
      const res = await fetch("/api/admin/dispatch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ check: true, ...next }) });
      const data = await res.json();
      if (turn !== latest.current) return;
      if (!res.ok) throw new Error(data.error || "Could not check the orders");
      setSmall({ min: data.minDeliveryAmount, list: data.small });
      setChoice(Object.fromEntries(data.small.map((o: Small) => [o.id, "HOLD" as Choice])));
    } catch (e: any) {
      if (turn !== latest.current) return;
      toast.error(e.message);
      setRun(null);
    } finally {
      if (turn === latest.current) setChecking(false);
    }
  };

  const handleDispatch = async () => {
    if (!run) return;
    setLoading(true);
    try {
      const pick = (c: Choice) => Object.entries(choice).filter(([, v]) => v === c).map(([k]) => k);
      const res = await fetch("/api/admin/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...run, shipSmall: pick("SHIP"), cancelSmall: pick("CANCEL") }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to dispatch");
      toast.success(
        `Dispatched ${data.count} ${slotName(run.slot).toLowerCase()} orders` +
          (data.held?.length ? ` · ${data.held.length} small kept in Processing` : "") +
          (data.cancelled?.length ? ` · ${data.cancelled.length} cancelled` : ""),
      );
      const left: Skipped[] = data.skipped || [];
      if (left.length) {
        // Keep the dialog open and list the orders that could not be dispatched
        setSkipped(left);
      } else {
        setShowConfirm(false);
        window.location.reload();
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={open}
        disabled={processingCount === 0}
        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Truck size={20} />
        <span>Dispatch ({processingCount})</span>
      </button>

      <AnimatePresence>
        {showConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
              onClick={() => { if (loading) return; if (skipped) window.location.reload(); else setShowConfirm(false); }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl shadow-2xl p-6 z-50 w-[calc(100%-2rem)] max-h-[90vh] overflow-y-auto ${small?.list.length && !skipped ? "max-w-4xl" : "max-w-md"}`}
            >
              {skipped ? (
                <>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">Some orders were not dispatched</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    These customers have no delivery code. Assign a code in{" "}
                    <Link href="/dashboard/admin/users" className="font-medium text-[#156A98] underline">Users</Link>
                    , then press Dispatch again.
                  </p>
                  <ul className="mb-6 max-h-60 overflow-y-auto divide-y rounded-lg border text-sm">
                    {skipped.map((o) => (
                      <li key={o.invoiceNo} className="flex justify-between gap-3 px-3 py-2 text-gray-700">
                        <span>#{o.invoiceNo} · {o.customerShopName || o.customerName}</span>
                        <span className="text-gray-500">{o.customerPhone}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => window.location.reload()}
                    className="w-full px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:opacity-90 transition"
                  >
                    OK
                  </button>
                </>
              ) : (
              <>
              <h3 className="text-xl font-bold text-gray-800 mb-4">Dispatch which delivery?</h3>
              <div className="mb-5">
                <DeliveryRunPicker status="PROCESSING" value={run} onChange={choose} disabled={loading} />
              </div>
              {!run ? null : checking || !small ? (
                <div className="mb-6 h-20 animate-pulse rounded-lg bg-gray-100" />
              ) : small.list.length === 0 ? (
                <p className="text-gray-600 mb-6">
                  The <strong>{slotName(run.slot)}</strong> orders up to {dayText(run.day)} will be marked as <strong>SHIPPED</strong> and go to their delivery boys. The other orders stay in Processing.
                </p>
              ) : (
                <div className="mb-6">
                  <p className="mb-3 text-sm text-gray-600">
                    <b className="text-amber-700">{small.list.length} invoice{small.list.length === 1 ? " is" : "s are"} below the minimum delivery amount ({tk(small.min)}).</b> Call the
                    shop, then choose for each. <b>Keep</b> leaves it in Processing (more may be added tomorrow). The other orders of this delivery are dispatched as usual.
                  </p>
                  <div className="overflow-x-auto rounded-lg border">
                    <ResponsiveTable className="w-full min-w-[720px] text-sm">
                      <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Shop</th>
                          <th className="px-3 py-2">Invoice</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                          <th className="px-3 py-2">Choose</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {small.list.map((o, i) => (
                          <tr key={o.id} className="align-top text-gray-700">
                            <td className="px-3 py-2">{i + 1}</td>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-gray-900">{o.customer.shop || o.customer.name}</div>
                              {o.customer.shop && <div>{o.customer.name}</div>}
                              <a href={`tel:${o.customer.phone}`} className="text-[#156A98] hover:underline">{o.customer.phone}</a>
                              <div className="text-xs text-gray-500">
                                {o.customer.address}
                                {o.customer.route ? ` · Route ${o.customer.route}` : ""}
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              #{o.invoiceNo}
                              <div className="text-xs text-gray-500">{o.items} product{o.items === 1 ? "" : "s"}</div>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="font-semibold text-gray-900">{tk(o.total)}</div>
                              <div className="text-xs text-red-600">{tk(o.shortBy)} short</div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="inline-flex overflow-hidden rounded-lg border text-xs font-semibold">
                                {(
                                  [
                                    ["SHIP", "Ship anyway", "bg-emerald-600 text-white"],
                                    ["HOLD", "Keep", "bg-gray-700 text-white"],
                                    ["CANCEL", "Cancel", "bg-red-600 text-white"],
                                  ] as const
                                ).map(([v, label, on]) => (
                                  <button
                                    key={v}
                                    type="button"
                                    onClick={() => setChoice({ ...choice, [o.id]: v })}
                                    className={`px-2.5 py-1.5 ${choice[o.id] === v ? on : "bg-white text-gray-600 hover:bg-gray-50"}`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </ResponsiveTable>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">A cancelled order shows the shop: &quot;Below the minimum delivery amount&quot;.</p>
                </div>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={loading}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDispatch}
                  disabled={loading || checking || !small || !run}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:opacity-90 transition disabled:opacity-50"
                >
                  {loading ? "Dispatching..." : "Confirm"}
                </button>
              </div>
              </>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
