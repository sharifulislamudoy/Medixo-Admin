"use client";
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import ForecastPanel from "@/components/admin/buying/ForecastPanel";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowLeft, CheckCircle, Clock, Lock, Package, PackageCheck, Users, Wallet, XCircle,
} from "lucide-react";
import { supplierTransaction } from "@/lib/supplierTransaction";

type Exchange = {
  id: string;
  quantity: number;
  replacedQuantity: number;
  status: "OPEN" | "DONE" | "CREDITED";
  note: string | null;
  createdAt: string;
};
type Offer = {
  id: string;
  vendorName: string;
  /** exchangeId set = boxes sent back (negative) or their replacement */
  entries: { quantity: number; exchangeId: string | null }[];
  exchanges: Exchange[];
  quantity: number;
  /** boxes this supplier won (cheapest rate first) */
  allocated: number;
  /** boxes of `allocated` marked "not coming" */
  shortQuantity: number;
  rate: string;
  createdAt: string;
};
type Row = {
  orderQuantity: number;
  mrp: number;
  sellPrice: number;
  costPrice: number;
  snapshotSku: string;
  id: string;
  snapshotName: string;
  unit: string;
  requiredQuantity: number;
  remaining: number;
  currentRate: string;
  breakEvenPrice: number | null;
  expectedCost: number | null;
  product?: { image: string; stock: { quantity: number } | null } | null;
  offers: Offer[];
};
type Board = {
  prNumber: string;
  status: boolean;
  state: "DRAFT" | "OPEN" | "CLOSED";
  opensAt: string | null;
  closedAt: string | null;
  createdAt: string;
  publicKey: string | null;
  expiresAt: string | null;
  items: Row[];
  sourceOrderIds: string[];
};

// green = at or below expected cost, yellow = less profit, red = above break-even (loss)
function rateTone(rate: number | string, row: Pick<Row, "breakEvenPrice" | "expectedCost">) {
  const c = Math.round(Number(rate) * 100);
  if (row.breakEvenPrice != null && c > Math.round(row.breakEvenPrice * 100)) return "text-red-600 font-semibold";
  if (row.expectedCost != null && c > Math.round(row.expectedCost * 100)) return "text-amber-600 font-semibold";
  return "text-green-700 font-semibold";
}

type ReportRow = {
  productId: string;
  name: string;
  ordered: number;
  kept: number;
  short: number;
  missing: number;
  customerReturned: number;
  ourFaultReturned: number;
  receivedQty: number;
  leftInStockQty: number;
  averageBuyRate: number | null;
  breakEvenPrice: number | null;
  revenue: number;
  paidToSuppliers: number;
  costOfKept: number;
  leftInStockValue: number;
  profit: number;
  estimated: boolean;
};
type Report = {
  rows: ReportRow[];
  totals: { revenue: number; paidToSuppliers: number; costOfKept: number; leftInStockValue: number; profit: number };
};

const money = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === "" ? "—" : `৳${Number(n).toFixed(2)}`;

function Stat({ label, value, tone = "text-gray-800" }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`text-sm font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

export default function BidMonitor({ id }: { id: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");
  const path = "/api/admin/procurement-boards/" + id;

  const refresh = useCallback(async () => {
    try {
      const r = await fetch(path, { cache: "no-store" });
      if (!r.ok) throw new Error("Could not load offers.");
      setBoard(await r.json());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection failed");
    }
  }, [path]);

  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  if (!board) {
    return error ? (
      <div className="py-12 text-center text-gray-500">{error}</div>
    ) : (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#0F9D8F]" />
      </div>
    );
  }

  const open = board.state === "OPEN";
  const offers = board.items.flatMap((i) => i.offers);
  const won = (o: Offer) => o.allocated;
  const normal = (o: Offer) => o.entries.filter((e) => !e.exchangeId).reduce((s, e) => s + e.quantity, 0);
  const committed = offers.reduce((sum, o) => sum + Math.round(Number(o.rate) * 100) * won(o), 0) / 100;
  const receivedValue =
    offers.reduce(
      (sum, o) => sum + Math.round(Number(o.rate) * 100) * o.entries.reduce((s, e) => s + e.quantity, 0),
      0,
    ) / 100;
  const suppliers = new Set(offers.filter((o) => won(o) > 0).map((o) => o.vendorName)).size;
  const coming = offers.reduce((s, o) => s + Math.max(0, won(o) - o.shortQuantity - normal(o)), 0);
  const short = offers.reduce((s, o) => s + o.shortQuantity, 0);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 xl:p-6">
      <Link
        href="/dashboard/admin/buying/history"
        className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-gray-800"
      >
        <ArrowLeft size={20} /> Buying history
      </Link>

      {/* Header */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm font-medium text-gray-500">Buying list</p>
            <h1 className="break-all text-2xl font-bold tracking-tight text-gray-800">{board.prNumber}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-600">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  open ? "bg-green-100 text-green-800" : board.state === "DRAFT" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-700"
                }`}
              >
                {open ? <CheckCircle size={12} /> : <XCircle size={12} />}
                {open ? "Open for suppliers" : board.state === "DRAFT" ? "Preparing" : "Closed"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock size={14} /> Opened {new Date(board.opensAt ?? board.createdAt).toLocaleString()}
                {board.state === "CLOSED" && (board.closedAt || board.expiresAt) && <> · closed {new Date((board.closedAt ?? board.expiresAt)!).toLocaleString()}</>}
              </span>
            </div>
          </div>
          {open && (
            <Link href="/dashboard/admin/buying" className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              <Lock size={16} /> Manage the open list
            </Link>
          )}
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Boxes go to the cheapest rate first. &quot;Gets&quot; = boxes the supplier won. Receive what arrives; if a supplier will not bring the rest,
          press &quot;Not coming&quot; so it is recorded as short and bought again on the next list.
        </p>
      </div>

      {board.state === "CLOSED" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>Each supplier&apos;s invoice (pending until the goods are checked) is on the Supplier invoices page.</span>
          <Link href="/dashboard/admin/buying/invoices" className="font-medium text-[#156A98] hover:underline">
            Open supplier invoices →
          </Link>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {[
          { icon: Package, label: "Products", value: board.items.length },
          { icon: Users, label: "Suppliers who won boxes", value: suppliers },
          { icon: Wallet, label: "Bought (won offers)", value: money(committed) },
          { icon: PackageCheck, label: "Received value", value: money(receivedValue) },
          { icon: Clock, label: "Boxes still coming", value: coming },
          { icon: XCircle, label: "Did not come (short)", value: short },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:gap-3 sm:p-4">
            <div className="shrink-0 rounded-lg bg-[#0F9D8F]/10 p-2 text-[#0F9D8F]">
              <Icon size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-sm font-semibold text-gray-800 sm:text-lg">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <SessionReport id={id} />

      {/* extra boxes suppliers offered (can still be accepted after closing, until goods are checked) */}
      <details className="rounded-xl border border-gray-200 bg-white" open={false}>
        <summary className="cursor-pointer px-6 py-4 font-semibold text-gray-800">Forecasts (extra boxes offered)</summary>
        <div className="px-4 pb-4">
          <ForecastPanel listId={id} version={0} onChange={() => void refresh()} />
        </div>
      </details>

      {/* Items */}
      {board.items.map((row) => {
        const stock = row.product?.stock?.quantity ?? 0;
        return (
          <div key={row.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-gray-200 bg-gray-50/50 px-6 py-4 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-white">
                  {row.product?.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.product.image} alt={row.snapshotName} className="h-full w-full object-contain p-1" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-gray-800">{row.snapshotName}</h2>
                  <p className="text-xs text-gray-500">SKU: {row.snapshotSku} · Unit: {row.unit}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
                <Stat label="Ordered" value={row.orderQuantity} />
                <Stat label="Required" value={row.requiredQuantity} tone="text-[#0F9D8F]" />
                <Stat label="Remaining" value={row.remaining} />
                <Stat label="Stock" value={stock} tone={stock < 0 ? "text-red-600" : "text-green-700"} />
                <Stat label="MRP" value={money(row.mrp)} />
                <Stat label="Max rate" value={money(row.currentRate)} tone={rateTone(row.currentRate, row)} />
                <Stat label="Expected" value={money(row.expectedCost)} />
                <Stat label="Break-even" value={money(row.breakEvenPrice)} />
              </div>
            </div>

            {row.offers.length === 0 ? (
              <p className="px-6 py-6 text-center text-sm text-gray-500">No offers yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <ResponsiveTable className="w-full min-w-[760px]">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      {["Supplier", "Time", "Rate", "Offered", "Gets", "Amount", "Received"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {row.offers.map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-gray-50/80">
                        <td className="px-4 py-3 text-sm font-medium text-gray-800">{o.vendorName}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{new Date(o.createdAt).toLocaleString()}</td>
                        <td className={`px-4 py-3 text-sm ${rateTone(o.rate, row)}`}>{money(o.rate)}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{o.quantity}</td>
                        <td className={`px-4 py-3 text-sm font-semibold ${o.allocated ? "text-green-700" : "text-gray-400"}`}>{o.allocated}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-800">{money((Math.round(Number(o.rate) * 100) * o.allocated) / 100)}</td>
                        <td className="px-4 py-3">
                          <Receive offer={o} unit={row.unit} refresh={refresh} closed={board.state === "CLOSED"} />
                          <SupplierExchanges offer={o} unit={row.unit} refresh={refresh} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </ResponsiveTable>
              </div>
            )}
          </div>
        );
      })}
    </motion.div>
  );
}

function Receive({ offer, unit, refresh, closed }: { offer: Offer; unit: string; refresh: () => Promise<void>; closed: boolean }) {
  const [busy, setBusy] = useState(false);
  // Normal receipts only (exchange boxes are shown separately)
  const received = offer.entries.filter((e) => !e.exchangeId).reduce((sum, entry) => sum + entry.quantity, 0);
  // only the boxes this supplier won, minus boxes marked "not coming"
  const due = offer.allocated - offer.shortQuantity;
  const remaining = due - received;
  if (offer.allocated === 0) return <span className="text-xs text-gray-400">Lost to a cheaper offer</span>;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 text-sm">
        <span className={received >= due ? "font-medium text-green-700" : "text-gray-700"}>
          {received} / {offer.allocated}
        </span>
        {offer.shortQuantity > 0 && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">{offer.shortQuantity} not coming</span>
        )}
        {received >= due && offer.shortQuantity === 0 && (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Fully received</span>
        )}
      </div>
      {remaining > 0 && (
        <form
          key={remaining}
          className="flex items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const quantity = Number(new FormData(form).get("quantity"));
            setBusy(true);
            const id = toast.loading("Saving receipt...");
            try {
              await supplierTransaction("/api/admin/supplier-offers/" + offer.id + "/receive", { quantity });
              form.reset();
              toast.success(`${quantity} ${unit} received and added to stock`, { id });
              await refresh();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not save receipt.", { id });
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-sm text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]"
            name="quantity"
            type="number"
            min="1"
            max={remaining}
            defaultValue={remaining}
            required
            aria-label={"Received quantity in " + unit}
          />
          <button
            className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-3 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            disabled={busy}
          >
            {busy ? "Saving..." : "Confirm received"}
          </button>
          {closed && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (!confirm(`${remaining} ${unit} from ${offer.vendorName} will not come? They will be recorded as short and bought again on the next list.`)) return;
                setBusy(true);
                const r = await fetch(`/api/admin/supplier-offers/${offer.id}/not-coming`, { method: "POST" });
                setBusy(false);
                if (r.ok) {
                  toast.success("Recorded as short");
                  await refresh();
                } else toast.error((await r.json().catch(() => ({}))).message || "Could not save");
              }}
              className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              Not coming
            </button>
          )}
        </form>
      )}
    </div>
  );
}

/**
 * Bad / wrong boxes from this supplier: send them back, then record the replacement.
 * Stock and the supplier's bill move together (boxes x offer rate). Not replaced = stays credited.
 */
function SupplierExchanges({ offer, unit, refresh }: { offer: Offer; unit: string; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const held = offer.entries.reduce((s, e) => s + e.quantity, 0);
  const run = async (label: string, path: string, fields: Record<string, string | number>) => {
    setBusy(true);
    const id = toast.loading(label);
    try {
      await supplierTransaction(path, fields);
      toast.success("Saved", { id });
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save.", { id });
    } finally {
      setBusy(false);
    }
  };
  if (held <= 0 && offer.exchanges.length === 0) return null;
  return (
    <div className="mt-2 space-y-1.5 border-t border-dashed border-gray-200 pt-2 text-xs">
      {offer.exchanges.map((ex) => (
        <div key={ex.id} className="rounded-lg bg-amber-50 px-2 py-1.5 text-amber-900">
          <div>
            Sent back {ex.quantity} {unit}
            {ex.note ? ` (${ex.note})` : ""} · replaced {ex.replacedQuantity}
            {ex.status === "DONE" && <span className="ml-1 font-medium text-green-700">· done</span>}
            {ex.status === "CREDITED" && (
              <span className="ml-1 font-medium">· {ex.quantity - ex.replacedQuantity} credited on the bill</span>
            )}
          </div>
          {ex.status === "OPEN" && (
            <form
              key={ex.replacedQuantity}
              className="mt-1 flex flex-wrap items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                const quantity = Number(new FormData(e.currentTarget).get("quantity"));
                void run("Saving replacement...", `/api/admin/supplier-exchanges/${ex.id}/replace`, { quantity });
              }}
            >
              <input
                name="quantity"
                type="number"
                min="1"
                max={ex.quantity - ex.replacedQuantity}
                defaultValue={ex.quantity - ex.replacedQuantity}
                className="w-16 rounded border border-gray-300 px-1.5 py-0.5 text-black"
                aria-label="Replacement quantity"
              />
              <button disabled={busy} className="rounded bg-[#0F9D8F] px-2 py-0.5 font-medium text-white disabled:opacity-50">
                Replacement received
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!confirm(`No more replacement? ${ex.quantity - ex.replacedQuantity} ${unit} will stay credited on this supplier's bill.`)) return;
                  setBusy(true);
                  const r = await fetch(`/api/admin/supplier-exchanges/${ex.id}/close`, { method: "POST" });
                  setBusy(false);
                  if (r.ok) await refresh();
                  else toast.error("Could not close.");
                }}
                className="rounded border border-amber-400 px-2 py-0.5 text-amber-800"
              >
                No replacement (keep credit)
              </button>
            </form>
          )}
        </div>
      ))}
      {held > 0 &&
        (open ? (
          <form
            className="flex flex-wrap items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run("Sending back...", `/api/admin/supplier-offers/${offer.id}/exchange`, {
                quantity: Number(f.get("quantity")),
                note: String(f.get("note") || ""),
              }).then(() => setOpen(false));
            }}
          >
            <input
              name="quantity"
              type="number"
              min="1"
              max={held}
              defaultValue={1}
              className="w-16 rounded border border-gray-300 px-1.5 py-0.5 text-black"
              aria-label="Boxes to send back"
            />
            <input name="note" placeholder="Why? (damaged, wrong item...)" className="w-44 rounded border border-gray-300 px-1.5 py-0.5 text-black" />
            <button disabled={busy} className="rounded bg-amber-600 px-2 py-0.5 font-medium text-white disabled:opacity-50">
              Send back
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-gray-500">
              Cancel
            </button>
          </form>
        ) : (
          <button onClick={() => setOpen(true)} className="text-amber-700 underline">
            Bad / wrong boxes? Send back for exchange
          </button>
        ))}
    </div>
  );
}

/** Session result: what customers kept and paid vs what we paid suppliers (from the server). */
function SessionReport({ id }: { id: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/procurement-boards/${id}/report`, { cache: "no-store" });
    if (r.ok) setReport(await r.json());
  }, [id]);
  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-6 py-4 text-left">
        <span className="font-semibold text-gray-800">Session profit / loss</span>
        <span className="text-sm text-[#0F9D8F]">{open ? "Hide" : "Show"}</span>
      </button>
      {open && !report && <p className="px-6 pb-4 text-sm text-gray-500">Loading…</p>}
      {open && report && (
        <div className="space-y-4 px-6 pb-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Stat label="Customers pay" value={money(report.totals.revenue)} />
            <Stat label="Paid to suppliers" value={money(report.totals.paidToSuppliers)} />
            <Stat label="Cost of boxes sold" value={money(report.totals.costOfKept)} />
            <Stat label="Left in stock (value)" value={money(report.totals.leftInStockValue)} />
            <Stat
              label="Profit"
              value={money(report.totals.profit)}
              tone={report.totals.profit < 0 ? "text-red-600" : "text-green-700"}
            />
          </div>
          <div className="overflow-x-auto">
            <ResponsiveTable className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-left text-xs uppercase text-gray-600">
                  {["Product", "Ordered", "Kept", "Not found", "Missing", "Returned", "Received", "Avg buy", "Break-even", "Customers pay", "Cost", "Profit"].map((h) => (
                    <th key={h} className="px-3 py-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y text-gray-700">
                {report.rows.map((r) => (
                  <tr key={r.productId}>
                    <td className="px-3 py-2 font-medium text-gray-800">{r.name}</td>
                    <td className="px-3 py-2">{r.ordered}</td>
                    <td className="px-3 py-2">{r.kept}</td>
                    <td className="px-3 py-2">{r.short || ""}</td>
                    <td className="px-3 py-2">{r.missing || ""}</td>
                    <td className="px-3 py-2" title={`customer ${r.customerReturned} · our mistake ${r.ourFaultReturned}`}>
                      {r.customerReturned + r.ourFaultReturned || ""}
                    </td>
                    <td className="px-3 py-2">
                      {r.receivedQty}
                      {r.leftInStockQty > 0 && <span className="text-xs text-gray-500"> ({r.leftInStockQty} to stock)</span>}
                    </td>
                    <td className="px-3 py-2">{money(r.averageBuyRate)}</td>
                    <td className="px-3 py-2">{money(r.breakEvenPrice)}</td>
                    <td className="px-3 py-2">{money(r.revenue)}</td>
                    <td className="px-3 py-2">
                      {money(r.costOfKept)}
                      {r.estimated && <span className="text-xs text-amber-600" title="Some boxes came from earlier stock: valued at expected cost"> est.</span>}
                    </td>
                    <td className={`px-3 py-2 font-semibold ${r.profit < 0 ? "text-red-600" : "text-green-700"}`}>{money(r.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
          <p className="text-xs text-gray-500">
            Every received box gets the same average rate. Cost of boxes sold + left in stock = paid to suppliers, to the paisa.
            "est." = some boxes came from earlier stock and are valued at the expected cost.
          </p>
        </div>
      )}
    </div>
  );
}
