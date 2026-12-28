"use client";

import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, PackageMinus, PackagePlus, RotateCcw, SlidersHorizontal } from "lucide-react";

type Movement = {
  id: string;
  type: string;
  change: number;
  balance: number;
  reference: string | null;
  party: string | null;
  note: string | null;
  createdAt: string;
};

type History = {
  product: {
    id: string;
    name: string;
    sku: string;
    image: string;
    mrp: number;
    sellPrice: number;
    brand: { name: string } | null;
    stock: number;
  };
  summary: { purchased: number; sold: number; returned: number; adjusted: number };
  movements: Movement[];
  total: number;
  page: number;
  totalPages: number;
};

const TYPE_LABEL: Record<string, string> = {
  OPENING: "Opening stock",
  SELL: "Sell",
  SELL_EDIT: "Sell (edited)",
  SELL_CANCEL: "Sell cancelled",
  SELL_RETURN: "Sell Return",
  MISSING: "Missing at delivery",
  PURCHASE: "Purchase",
  PURCHASE_EDIT: "Purchase (edited)",
  PURCHASE_DELETE: "Purchase deleted",
  SUPPLIER_RECEIVE: "Supplier receive",
  ADJUSTMENT: "Stock adjustment",
};

const fmtDate = (d: string) =>
  new Date(d).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  });

const signed = (n: number) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2));

function pageList(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out: (number | "...")[] = [];
  pages.forEach((p, i) => {
    if (i && p - pages[i - 1] > 1) out.push("...");
    out.push(p);
  });
  return out;
}

export default function StockHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<History | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${id}/stock-history?page=${page}`, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 404 ? "Product not found" : "Could not load stock history");
      setData(await res.json());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load stock history");
    } finally {
      setLoading(false);
    }
  }, [id, page]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return error ? (
      <div className="py-12 text-center text-gray-500">{error}</div>
    ) : (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#0F9D8F]" />
      </div>
    );
  }

  const { product, summary, movements } = data;
  const from = data.total ? (data.page - 1) * 25 + 1 : 0;
  const to = Math.min(data.page * 25, data.total);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/admin/products"
        className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-gray-800"
      >
        <ArrowLeft size={20} /> Back to products
      </Link>

      {/* Product header */}
      <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={product.image} alt={product.name} className="h-full w-full object-contain p-1" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-500">Product stock history</p>
          <h1 className="truncate text-2xl font-bold text-gray-800">{product.name}</h1>
          <p className="text-sm text-gray-500">
            SKU {product.sku}
            {product.brand && <> · {product.brand.name}</>} · MRP ৳{product.mrp}
          </p>
        </div>
        <div className="rounded-xl bg-gray-50 px-5 py-3 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Current stock</p>
          <p className={`text-3xl font-bold ${product.stock < 0 ? "text-red-600" : "text-gray-800"}`}>{product.stock}</p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { icon: PackagePlus, label: "Purchased / received", value: summary.purchased, tone: "text-green-700" },
          { icon: PackageMinus, label: "Sold", value: summary.sold, tone: "text-red-600" },
          { icon: RotateCcw, label: "Returned / missing", value: summary.returned, tone: "text-blue-700" },
          { icon: SlidersHorizontal, label: "Opening & adjustments", value: summary.adjusted, tone: "text-gray-800" },
        ].map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="rounded-lg bg-[#0F9D8F]/10 p-2 text-[#0F9D8F]">
              <Icon size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className={`text-lg font-semibold ${tone}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* History table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <ResponsiveTable className={`w-full min-w-[900px] ${loading ? "opacity-60" : ""}`}>
            <thead>
              <tr className="bg-[#156A98] text-left text-sm font-semibold text-white">
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Quantity change</th>
                <th className="px-4 py-3">New Quantity</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reference No</th>
                <th className="px-4 py-3">Customer/Supplier information</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-500">
                    No stock movement yet.
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id} className="text-sm transition-colors hover:bg-gray-50">
                    <td className="px-4 py-2.5 text-gray-800">
                      {TYPE_LABEL[m.type] ?? m.type}
                      {m.note && <span className="block text-xs text-gray-400">{m.note}</span>}
                    </td>
                    <td className={`px-4 py-2.5 font-medium ${m.change > 0 ? "text-green-600" : m.change < 0 ? "text-red-600" : "text-gray-500"}`}>
                      {signed(m.change)}
                    </td>
                    <td className={`px-4 py-2.5 ${m.balance < 0 ? "text-red-600" : "text-gray-800"}`}>{m.balance.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-gray-700">{fmtDate(m.createdAt)}</td>
                    <td className="px-4 py-2.5 text-gray-700">{m.reference || "—"}</td>
                    <td className="px-4 py-2.5 text-gray-700">{m.party || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </ResponsiveTable>
        </div>

        {data.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-600">
            <span>
              Showing {from} to {to} of {data.total} entries
            </span>
            <div className="flex overflow-hidden rounded-md border">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 hover:bg-gray-100 disabled:opacity-40"
              >
                Previous
              </button>
              {pageList(data.page, data.totalPages).map((p, i) =>
                p === "..." ? (
                  <span key={`e${i}`} className="border-l px-3 py-1.5 text-gray-400">…</span>
                ) : (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`border-l px-3 py-1.5 ${p === data.page ? "bg-[#156A98] text-white" : "hover:bg-gray-100"}`}
                  >
                    {p}
                  </button>
                ),
              )}
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage(page + 1)}
                className="border-l px-3 py-1.5 hover:bg-gray-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
