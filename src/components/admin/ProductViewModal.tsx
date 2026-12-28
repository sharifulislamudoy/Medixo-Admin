"use client";

import Link from "next/link";
import { History } from "lucide-react";
import Modal from "@/components/ui/Modal";

export interface ViewProduct {
  id: string;
  name: string;
  category: string;
  sku: string;
  mrp: number;
  generic: { name: string } | null;
  brand: { name: string } | null;
  image: string;
  sellPrice: number;
  costPrice: number;
  stock: number;
  orderLimit: number;
  analysis?: { margin: number | null; status: string; minMargin: number };
  status: boolean;
  createdAt: string;
}

/** (a − b) / base, as a % */
const pct = (a: number, b: number, base: number) => (a > 0 && b > 0 && base > 0 ? `${(((a - b) / base) * 100).toFixed(2)}%` : "—");

const money = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `৳${Number(n).toFixed(2)}`);

export default function ProductViewModal({ product, onClose }: { product: ViewProduct | null; onClose: () => void }) {
  if (!product) return null;

  const rows: [string, React.ReactNode][] = [
    ["SKU", product.sku],
    ["Category", product.category.replace(/_/g, " ")],
    ["Company", product.brand?.name || "—"],
    ["Generic", product.generic?.name || "—"],
    ["Order limit", `${product.orderLimit} per shop, per delivery`],
    ["MRP", product.mrp > 0 ? money(product.mrp) : "—"],
    ["Cost", product.costPrice > 0 ? money(product.costPrice) : "—"],
    ["Sell price", product.sellPrice > 0 ? money(product.sellPrice) : <span key="sp" className="text-red-600">Not set</span>],
    ["Purchase discount", pct(product.mrp, product.costPrice, product.mrp)],
    ["Discount from MRP", pct(product.mrp, product.sellPrice, product.mrp)],
    [
      "Profit on cost",
      product.costPrice > 0 && product.sellPrice > 0 ? (
        <span key="m" className={product.sellPrice < product.costPrice ? "text-red-600" : ""}>
          {(((product.sellPrice - product.costPrice) / product.costPrice) * 100).toFixed(2)}%
          {product.analysis && <span className="ml-1 text-xs font-normal text-gray-500">(minimum {product.analysis.minMargin}%)</span>}
        </span>
      ) : (
        "—"
      ),
    ],
    ["Added on", new Date(product.createdAt).toLocaleDateString("en-GB")],
  ];

  return (
    <Modal isOpen={!!product} onClose={onClose}>
      <div className="max-h-[80vh] overflow-y-auto text-left">
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="flex h-44 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 sm:w-44">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={product.image} alt={product.name} className="h-full w-full object-contain p-2" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-gray-800">{product.name}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  product.status ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"
                }`}
              >
                {product.status ? "Visible to customers" : "Hidden from customers"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  product.stock < 0 ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-800"
                }`}
              >
                Stock: {product.stock}
              </span>
            </div>
            <Link
              href={`/dashboard/admin/products/${product.id}/stock-history`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#156A98] hover:underline"
            >
              <History size={15} /> Product stock history
            </Link>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b border-gray-100 py-2 text-sm">
              <dt className="text-gray-500">{label}</dt>
              <dd className="text-right font-medium text-gray-800">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
