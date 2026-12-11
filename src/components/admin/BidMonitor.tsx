"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowLeft, CheckCircle, Clock, Copy, Lock, Package, PackageCheck, Users, Wallet, XCircle,
} from "lucide-react";
import { supplierTransaction } from "@/lib/supplierTransaction";

type Offer = {
  id: string;
  vendorName: string;
  entries: { quantity: number }[];
  quantity: number;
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
  product?: { image: string; stock: { quantity: number } | null } | null;
  offers: Offer[];
};
type Board = {
  prNumber: string;
  status: boolean;
  publicKey: string;
  expiresAt: string;
  items: Row[];
  sourceOrderIds: string[];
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

  const link = location.origin + "/p/" + board.publicKey;
  const open = board.status && new Date(board.expiresAt) > new Date();
  const offers = board.items.flatMap((i) => i.offers);
  const committed = offers.reduce((sum, o) => sum + Math.round(Number(o.rate) * 100) * o.quantity, 0) / 100;
  const receivedValue =
    offers.reduce(
      (sum, o) => sum + Math.round(Number(o.rate) * 100) * o.entries.reduce((s, e) => s + e.quantity, 0),
      0,
    ) / 100;
  const suppliers = new Set(offers.map((o) => o.vendorName)).size;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Supplier link copied");
    } catch {
      toast.error("Select the link and copy it manually");
    }
  };

  const closeBidding = async () => {
    if (!confirm("Close bidding for every supplier?")) return;
    const res = await fetch(path + "/close", { method: "POST" });
    if (res.ok) toast.success("Bidding closed");
    else toast.error("Could not close bidding");
    await refresh();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 p-4 md:p-6">
      <Link
        href="/dashboard/admin/procurement"
        className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-gray-800"
      >
        <ArrowLeft size={20} /> All procurements
      </Link>

      {/* Header */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm font-medium text-gray-500">Supplier offers</p>
            <h1 className="text-3xl font-bold tracking-tight text-gray-800">{board.prNumber}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-600">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  open ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"
                }`}
              >
                {open ? <CheckCircle size={12} /> : <XCircle size={12} />}
                {open ? "Open for bids" : "Closed"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock size={14} /> {open ? "Closes" : "Closed at"} {new Date(board.expiresAt).toLocaleString()}
              </span>
            </div>
          </div>
          {open && (
            <button
              onClick={closeBidding}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Lock size={16} /> Close bidding
            </button>
          )}
        </div>

        {/* Supplier link */}
        <div className="mt-5">
          <label className="mb-1 block text-sm font-medium text-gray-700">Supplier link</label>
          <div className="flex gap-2">
            <input
              aria-label="Common supplier link"
              className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-2 text-sm text-gray-700 outline-none"
              value={link}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <button
              onClick={copyLink}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm hover:opacity-90"
            >
              <Copy size={16} /> Copy
            </button>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { icon: Package, label: "Products", value: board.items.length },
          { icon: Users, label: "Suppliers bidding", value: suppliers },
          { icon: Wallet, label: "Committed", value: money(committed) },
          { icon: PackageCheck, label: "Received value", value: money(receivedValue) },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="rounded-lg bg-[#0F9D8F]/10 p-2 text-[#0F9D8F]">
              <Icon size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-lg font-semibold text-gray-800">{value}</p>
            </div>
          </div>
        ))}
      </div>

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
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <Stat label="Ordered" value={row.orderQuantity} />
                <Stat label="Required" value={row.requiredQuantity} tone="text-[#0F9D8F]" />
                <Stat label="Remaining" value={row.remaining} />
                <Stat label="Stock" value={stock} tone={stock < 0 ? "text-red-600" : "text-green-700"} />
                <Stat label="MRP" value={money(row.mrp)} />
                <Stat label="Ceiling" value={money(row.currentRate)} />
              </div>
            </div>

            {row.offers.length === 0 ? (
              <p className="px-6 py-6 text-center text-sm text-gray-500">No offers yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      {["Supplier", "Time", "Quantity", "Rate", "Amount", "Received"].map((h) => (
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
                        <td className="px-4 py-3 text-sm text-gray-700">{o.quantity}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{money(o.rate)}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-800">{money(o.quantity * Number(o.rate))}</td>
                        <td className="px-4 py-3">
                          <Receive offer={o} unit={row.unit} refresh={refresh} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </motion.div>
  );
}

function Receive({ offer, unit, refresh }: { offer: Offer; unit: string; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const received = offer.entries.reduce((sum, entry) => sum + entry.quantity, 0);
  const remaining = offer.quantity - received;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 text-sm">
        <span className={received >= offer.quantity ? "font-medium text-green-700" : "text-gray-700"}>
          {received} / {offer.quantity}
        </span>
        {received >= offer.quantity && (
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
        </form>
      )}
    </div>
  );
}
