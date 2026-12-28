"use client";
// Edit everything about one product in one place: details AND price.
// Opens from Admin > Products and from Pricing alerts; loads the product itself by id.

import { useState, useEffect } from "react";
import { PriceDriftReview, priceDriftCount } from "@/components/admin/PriceDrift";
import { motion } from "framer-motion";
import Modal from "@/components/ui/Modal";
import toast from "react-hot-toast";
import ImagePickerField from "@/components/media/ImagePickerField";
import { productCategories } from "@/components/admin/CreateProductModal";
import { LIMIT_ERROR, parseLimit } from "@/components/admin/BulkLimitModal";
import PriceFields, { belowMinimum, priceBody, priceErrors, type PriceForm } from "@/components/admin/PriceFields";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  productId: string | null;
}

type Loaded = {
  id: string;
  name: string;
  sku: string;
  category: string;
  image: string;
  stock: number;
  orderLimit: number;
  mrp: number;
  costPrice: number;
  sellPrice: number;
  generic: { name: string } | null;
  brand: { name: string } | null;
  analysis: { minMargin: number };
};

const inputClass =
  "w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none text-black";

const money = (n: number) => (n > 0 ? String(n) : "");

export default function EditProductModal({ isOpen, onClose, onSuccess, productId }: Props) {
  const [product, setProduct] = useState<Loaded | null>(null);
  const [form, setForm] = useState({ name: "", category: "MEDICINE", genericName: "", brandName: "", image: "", stock: "0", orderLimit: "5" });
  const [prices, setPrices] = useState<PriceForm>({ mrp: "", costPrice: "", sellPrice: "" });
  const [loading, setLoading] = useState(false);
  const [genericSuggestions, setGenericSuggestions] = useState<string[]>([]);
  const [brandSuggestions, setBrandSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen || !productId) return;
    setProduct(null);
    let gone = false;
    fetch(`/api/admin/catalog/${productId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((p: Loaded) => {
        if (gone) return;
        setProduct(p);
        setForm({
          name: p.name,
          category: p.category,
          genericName: p.generic?.name || "",
          brandName: p.brand?.name || "",
          image: p.image,
          stock: String(p.stock ?? 0),
          orderLimit: String(p.orderLimit ?? 5),
        });
        setPrices({ mrp: money(p.mrp), costPrice: money(p.costPrice), sellPrice: money(p.sellPrice) });
      })
      .catch(() => toast.error("Could not load the product"));
    return () => {
      gone = true;
    };
  }, [isOpen, productId]);

  useEffect(() => {
    fetch("/api/generics").then((res) => res.json()).then(setGenericSuggestions).catch(() => {});
    fetch("/api/brands").then((res) => res.json()).then(setBrandSuggestions).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!form.name || !form.category || !form.image) return toast.error("Please fill all required fields");
    if (parseLimit(form.orderLimit) === null) return toast.error(LIMIT_ERROR);
    const errs = priceErrors(prices);
    if (errs.length) return toast.error(errs[0]);
    if (belowMinimum(prices, product.analysis.minMargin) && !confirm(`Sell price is under cost + ${product.analysis.minMargin}% minimum profit. Save anyway?\n\n(It will be listed under Pricing → Needs attention.)`)) return;

    const stockChanged = form.stock.trim() !== "" && Number(form.stock) !== Number(product.stock ?? 0);
    if (stockChanged && !Number.isInteger(Number(form.stock))) return toast.error("Stock must be a whole number (it can be negative).");

    setLoading(true);
    const toastId = toast.loading("Saving product...");
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        // Stock is only sent when the admin changed it, so orders placed while this form was open are not overwritten.
        body: JSON.stringify({ ...form, stock: stockChanged ? form.stock : undefined, ...priceBody(prices) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || d.message || "Failed to update");
      toast.success("Product saved", { id: toastId });
      // open orders still carrying the old sell price → let the admin review them
      if (await priceDriftCount([product.id])) setDriftFor(product.id);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || "Failed to update product", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const [driftFor, setDriftFor] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  return (
    <>
    {driftFor && <PriceDriftReview productIds={[driftFor]} onClose={() => setDriftFor(null)} />}
    <Modal isOpen={isOpen && !!productId} onClose={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="max-h-[80vh] overflow-y-auto p-1"
      >
        <h2 className="mb-1 text-2xl font-bold text-gray-800">Edit Product</h2>
        {product && <p className="mb-5 text-xs text-gray-500">SKU {product.sku}</p>}

        {!product ? (
          <p className="py-10 text-center text-gray-500">Loading…</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Product Name *</label>
              <input type="text" name="name" value={form.name} onChange={handleChange} className={inputClass} required />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Category *</label>
                <select name="category" value={form.category} onChange={handleChange} className={inputClass} required>
                  {productCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Stock Quantity</label>
                <input type="number" step="1" name="stock" value={form.stock} onChange={handleChange} className={`${inputClass} ${Number(form.stock) < 0 ? "border-red-400 text-red-700" : ""}`} />
                {Number(form.stock) < 0 && (
                  <p className="mt-1 text-xs text-red-600">Short by {Math.abs(Number(form.stock))}: orders already took more than you had in stock.</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Generic</label>
                <input type="text" name="genericName" value={form.genericName} onChange={handleChange} list="generic-suggestions-edit" className={inputClass} placeholder="Type or select" />
                <datalist id="generic-suggestions-edit">
                  {genericSuggestions.map((g) => <option key={g} value={g} />)}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Company</label>
                <input type="text" name="brandName" value={form.brandName} onChange={handleChange} list="brand-suggestions-edit" className={inputClass} placeholder="Type or select" />
                <datalist id="brand-suggestions-edit">
                  {brandSuggestions.map((b) => <option key={b} value={b} />)}
                </datalist>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Order limit</label>
              <input type="number" min="1" max="9999" step="1" name="orderLimit" value={form.orderLimit} onChange={handleChange} className={inputClass} />
              <p className="mt-1 text-xs text-gray-500">The most one shop can order until earlier orders are delivered.</p>
            </div>

            <PriceFields value={prices} onChange={setPrices} minMargin={product.analysis.minMargin} />

            <ImagePickerField label="Product Image" required value={form.image} onChange={(url) => setForm((prev) => ({ ...prev, image: url }))} />

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] py-3 font-medium text-white shadow-md hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Product"}
            </motion.button>
          </form>
        )}
      </motion.div>
    </Modal>
    </>
  );
}
