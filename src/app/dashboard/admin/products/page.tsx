"use client";
// Admin > Products: product details AND prices in one list.
// Filter by category / company / generic / price status, sort, tick products and change prices in bulk.

import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { isExternalImage } from "@/lib/image-src";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Percent } from "lucide-react";
import Modal from "@/components/ui/Modal";
import CreateProductModal from "@/components/admin/CreateProductModal";
import EditProductModal from "@/components/admin/EditProductModal";
import ProductActionsMenu from "@/components/admin/ProductActionsMenu";
import ProductViewModal from "@/components/admin/ProductViewModal";
import BulkPriceModal, { type BulkTarget } from "@/components/admin/BulkPriceModal";
import BulkLimitModal from "@/components/admin/BulkLimitModal";
import ProductFilters, {
  describeFilters,
  emptyFilters,
  filterQuery,
  PRICE_STATUS,
  refreshFacets,
  STATUS_TONE,
  targetFilter,
  useFacets,
  type Filters,
} from "@/components/admin/ProductFilters";

interface Product {
  id: string;
  name: string;
  category: string;
  sku: string;
  mrp: number;
  costPrice: number;
  sellPrice: number;
  offMrp: number | null;
  generic: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  image: string;
  stock: number;
  orderLimit: number;
  status: boolean;
  createdAt: string;
  analysis: { status: string; margin: number | null; minMargin: number };
}

type Page = { total: number; page: number; pages: number; pageSize: number; counts: Record<string, number>; items: Product[] };

const taka = (n: number) => `৳${n.toFixed(2)}`;

function readUrl(): { filters: Filters; page: number } {
  if (typeof window === "undefined") return { filters: emptyFilters, page: 1 };
  const p = new URLSearchParams(window.location.search);
  const f = { ...emptyFilters };
  for (const k of Object.keys(f) as (keyof Filters)[]) if (p.get(k)) f[k] = p.get(k)!;
  return { filters: f, page: Number(p.get("page")) || 1 };
}

export default function AdminProductsPage() {
  const router = useRouter();
  const facets = useFacets();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{ product: Product; newValue: boolean } | null>(null);

  // filters live in the address bar, so Back (e.g. from stock history) returns to the same list
  useEffect(() => {
    const u = readUrl();
    setFilters(u.filters);
    setPage(u.page);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const qs = filterQuery({ ...filters, ...(filters.sort === "newest" ? { sort: "", dir: "" } : {}), page: page > 1 ? String(page) : "" });
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [filters, page, ready]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/catalog?${filterQuery({ ...filters, page: String(page) })}`, { cache: "no-store" });
      if (res.status === 401) {
        toast.error("You are not authorized. Please log in as admin.");
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
    } catch {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  }, [filters, page, router]);

  useEffect(() => {
    if (ready) void fetchProducts();
  }, [fetchProducts, ready]);

  const changeFilters = (f: Filters) => {
    setFilters(f);
    setPage(1);
    // a new filter = a new list: forget what was ticked
    setSelected(new Set());
    setAllMatching(false);
  };

  const afterSave = () => {
    refreshFacets();
    void fetchProducts();
  };

  const handleDelete = async (product: Product) => {
    const toastId = toast.loading("Deleting product...");
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Product deleted", { id: toastId });
      afterSave();
    } catch {
      toast.error("Failed to delete", { id: toastId });
    }
    setConfirmDelete(null);
  };

  const handleToggle = async (product: Product, newValue: boolean) => {
    const toastId = toast.loading("Updating status...");
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newValue }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.error || "Failed to update");
      }
      toast.success("Status updated", { id: toastId });
      void fetchProducts();
    } catch (error) {
      toast.error((error as Error).message || "Failed to update", { id: toastId });
    }
    setConfirmToggle(null);
  };

  const items = data?.items ?? [];
  const pageAllTicked = items.length > 0 && items.every((p) => selected.has(p.id));
  const tickPage = (on: boolean) => {
    const s = new Set(selected);
    items.forEach((p) => (on ? s.add(p.id) : s.delete(p.id)));
    setSelected(s);
    if (!on) setAllMatching(false);
  };
  const tick = (id: string, on: boolean) => {
    const s = new Set(selected);
    if (on) s.add(id);
    else s.delete(id);
    setSelected(s);
    if (!on) setAllMatching(false);
  };

  const filterText = describeFilters(filters, facets);
  const bulkTarget = useMemo<BulkTarget | null>(() => {
    if (allMatching || selected.size === 0) return { filter: targetFilter(filters) };
    return { productIds: [...selected] };
  }, [allMatching, selected, filters]);
  const bulkLabel =
    allMatching || selected.size === 0
      ? `${filterText ? `All ${data?.total ?? 0} products matching: ${filterText}` : `ALL ${data?.total ?? 0} products`}`
      : `${selected.size} selected product(s)`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Products</h1>
          <p className="text-sm text-gray-500">Details and prices in one place. Products that need a price decision are listed in Pricing.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#156A98] px-4 py-2 text-[#156A98] hover:bg-[#156A98]/5"
          >
            <Percent size={16} /> Bulk price change
          </button>
          <button
            onClick={() => setLimitOpen(true)}
            className="whitespace-nowrap rounded-lg border border-[#156A98] px-4 py-2 text-[#156A98] hover:bg-[#156A98]/5"
          >
            Set order limit
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="whitespace-nowrap rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-6 py-2 text-white shadow-md hover:shadow-lg"
          >
            + Add Product
          </button>
        </div>
      </div>

      <ProductFilters value={filters} onChange={changeFilters} facets={facets} />

      {data && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-gray-600">{data.total} products</span>
          {Object.entries(PRICE_STATUS)
            .filter(([k]) => k !== "ALERT" && k !== "OK" && data.counts[k])
            .map(([k, label]) => (
              <button
                key={k}
                onClick={() => changeFilters({ ...filters, price: filters.price === k ? "" : k })}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_TONE[k]} ${filters.price === k ? "ring-2 ring-[#0F9D8F]" : ""}`}
              >
                {label}: {data.counts[k]}
              </button>
            ))}
        </div>
      )}

      {(selected.size > 0 || allMatching) && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#0F9D8F]/10 px-4 py-2 text-sm text-gray-800">
          <span className="font-medium">{allMatching ? `All ${data?.total ?? 0} matching products selected` : `${selected.size} selected`}</span>
          {!allMatching && pageAllTicked && (data?.total ?? 0) > selected.size && (
            <button onClick={() => setAllMatching(true)} className="text-[#156A98] underline">
              Select all {data?.total} matching products
            </button>
          )}
          <button onClick={() => setBulkOpen(true)} className="rounded bg-[#156A98] px-3 py-1 text-white">
            Change prices…
          </button>
          <button onClick={() => setLimitOpen(true)} className="rounded bg-[#156A98] px-3 py-1 text-white">
            Set order limit…
          </button>
          <button
            onClick={() => {
              setSelected(new Set());
              setAllMatching(false);
            }}
            className="text-gray-600 underline"
          >
            Clear selection
          </button>
        </div>
      )}

      <div className="relative overflow-x-auto rounded-xl bg-white shadow">
        {loading && <div className="absolute inset-0 z-10 flex items-start justify-center bg-white/60 pt-16"><div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-[#0F9D8F]" /></div>}
        <ResponsiveTable className="w-full min-w-[1200px]">
          <thead className="border-b bg-gray-100">
            <tr className="text-left text-xs font-medium uppercase text-gray-500">
              <th className="px-3 py-2">
                <input type="checkbox" checked={pageAllTicked || allMatching} onChange={(e) => tickPage(e.target.checked)} aria-label="Select page" />
              </th>
              <th className="px-2 py-2">Actions</th>
              <th className="px-2 py-2">Image</th>
              <th className="px-2 py-2">Name / Generic</th>
              <th className="px-2 py-2">SKU</th>
              <th className="px-2 py-2">Company</th>
              <th className="px-2 py-2">Category</th>
              <th className="px-2 py-2">Stock</th>
              <th className="px-2 py-2">Order limit</th>
              <th className="px-2 py-2">MRP</th>
              <th className="px-2 py-2">Sell price</th>
              <th className="px-2 py-2">Profit</th>
              <th className="px-2 py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {items.map((product) => {
              const a = product.analysis;
              const isTicked = allMatching || selected.has(product.id);
              return (
                <tr key={product.id} className={`hover:bg-gray-50 ${isTicked ? "bg-[#0F9D8F]/5" : ""}`}>
                  <td className="px-3 py-2">
                    <input type="checkbox" checked={isTicked} onChange={(e) => tick(product.id, e.target.checked)} aria-label={`Select ${product.name}`} />
                  </td>
                  <td className="px-2 py-2">
                    <ProductActionsMenu
                      onView={() => setViewProduct(product)}
                      onEdit={() => setEditId(product.id)}
                      onDelete={() => setConfirmDelete(product)}
                      onStockHistory={() => router.push(`/dashboard/admin/products/${product.id}/stock-history`)}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg">
                      <Image
                        src={product.image}
                        unoptimized={isExternalImage(product.image)}
                        alt={product.name}
                        // a photo that fails here is re-checked by the server and listed under Images
                        onError={() => fetch(`/api/public/product-images/${product.id}/broken`, { method: "POST" }).catch(() => {})}
                        fill
                        className="object-cover"
                      />
                    </div>
                  </td>
                  <td className="max-w-[260px] px-2 py-2">
                    <button onClick={() => setEditId(product.id)} className="text-left text-sm font-medium text-gray-900 hover:text-[#156A98]">
                      {product.name}
                    </button>
                    <div className="text-xs text-gray-500">{product.generic?.name ?? "—"}</div>
                  </td>
                  <td className="px-2 py-2 text-sm text-gray-600">{product.sku}</td>
                  <td className="px-2 py-2 text-sm text-gray-600">{product.brand?.name || "—"}</td>
                  <td className="px-2 py-2 text-xs text-gray-600">{product.category.replace(/_/g, " ")}</td>
                  <td className={`px-2 py-2 text-sm font-medium ${product.stock < 0 ? "text-red-600" : "text-gray-700"}`}>{product.stock}</td>
                  <td className="px-2 py-2 text-sm text-gray-700">{product.orderLimit}</td>
                  <td className="px-2 py-2 text-sm text-gray-600">{product.mrp > 0 ? taka(product.mrp) : "—"}</td>
                  <td className="px-2 py-2 text-sm">
                    {product.sellPrice > 0 ? (
                      <>
                        <div className="font-medium text-gray-900">{taka(product.sellPrice)}</div>
                        {product.offMrp != null && <div className="text-xs text-gray-500">{product.offMrp.toFixed(2)}% off MRP</div>}
                      </>
                    ) : (
                      <span className="text-red-600">Not set</span>
                    )}
                  </td>
                  <td className="px-2 py-2 text-sm">
                    <div className={a.margin != null && a.margin < 0 ? "text-red-600" : "text-gray-800"}>{a.margin == null ? "—" : `${a.margin.toFixed(2)}%`}</div>
                    {a.status !== "OK" && (
                      <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE[a.status] ?? "bg-gray-100"}`}>
                        {PRICE_STATUS[a.status] ?? a.status}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <button
                      onClick={() => setConfirmToggle({ product, newValue: !product.status })}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full focus:outline-none focus:ring-2 focus:ring-[#156A98] focus:ring-offset-2 ${product.status ? "bg-green-600" : "bg-gray-300"}`}
                      aria-label="Visible to customers"
                    >
                      <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-md transition-all duration-200 ${product.status ? "left-[calc(100%-18px)]" : "left-[2px]"}`} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ResponsiveTable>
        {data && data.pages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-gray-600">
            <span>
              Showing {(data.page - 1) * data.pageSize + 1} to {Math.min(data.page * data.pageSize, data.total)} of {data.total} products
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(data.page - 1)} disabled={data.page <= 1} className="rounded border px-3 py-1 hover:bg-gray-50 disabled:opacity-40">
                Prev
              </button>
              <span>Page {data.page} / {data.pages}</span>
              <button onClick={() => setPage(data.page + 1)} disabled={data.page >= data.pages} className="rounded border px-3 py-1 hover:bg-gray-50 disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        )}
        {data && data.total === 0 && <div className="py-12 text-center text-gray-500">No products found.</div>}
      </div>

      <CreateProductModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onSuccess={afterSave} />
      <EditProductModal isOpen={!!editId} productId={editId} onClose={() => setEditId(null)} onSuccess={afterSave} />
      <ProductViewModal product={viewProduct} onClose={() => setViewProduct(null)} />
      <BulkPriceModal
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        target={bulkTarget}
        targetLabel={bulkLabel}
        onDone={() => {
          setSelected(new Set());
          setAllMatching(false);
          void fetchProducts();
        }}
      />

      <BulkLimitModal
        isOpen={limitOpen}
        onClose={() => setLimitOpen(false)}
        target={bulkTarget}
        targetLabel={bulkLabel}
        onDone={() => {
          setSelected(new Set());
          setAllMatching(false);
          void fetchProducts();
        }}
      />

      <Modal isOpen={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <div className="p-6">
          <h3 className="mb-4 text-lg font-medium text-gray-900">Confirm Delete</h3>
          <p className="text-sm text-gray-500">
            Are you sure you want to delete <span className="font-semibold">{confirmDelete?.name}</span>? This action cannot be undone.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setConfirmDelete(null)} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
              Cancel
            </button>
            <button onClick={() => confirmDelete && handleDelete(confirmDelete)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
              Delete
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!confirmToggle} onClose={() => setConfirmToggle(null)}>
        <div className="p-6">
          <h3 className="mb-4 text-lg font-medium text-gray-900">Confirm Change</h3>
          <p className="text-sm text-gray-500">
            {confirmToggle?.newValue ? "Show" : "Hide"} <span className="font-semibold">{confirmToggle?.product.name}</span>{" "}
            {confirmToggle?.newValue ? "to" : "from"} customers?
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setConfirmToggle(null)} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
              Cancel
            </button>
            <button
              onClick={() => confirmToggle && handleToggle(confirmToggle.product, confirmToggle.newValue)}
              className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Confirm
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
