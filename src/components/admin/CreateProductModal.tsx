"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Modal from "@/components/ui/Modal";
import toast from "react-hot-toast";
import ImagePickerField from "@/components/media/ImagePickerField";
import { LIMIT_ERROR, parseLimit } from "@/components/admin/BulkLimitModal";
import PriceFields, { belowMinimum, priceBody, priceErrors, type PriceForm } from "@/components/admin/PriceFields";

export const productCategories = [
  "MEDICINE",
  "SURGICAL",
  "OTC",
  "HERBAL",
  "DIABETES_CARE",
  "CARDIAC",
  "INJECTABLE",
  "MEDI_DEVICE",
  "EYE_DROPS",
  "CONDOMS",
  "SOAP_SHAMPOO",
  "UPDATE_CAMPAIGN",
  "OTHER",
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const emptyForm = {
  name: "",
  category: "MEDICINE",
  genericName: "",
  brandName: "",
  image: "",
  stock: "0",
  orderLimit: "5",
};

const inputClass =
  "w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none text-black";

const emptyPrices: PriceForm = { mrp: "", costPrice: "", sellPrice: "" };

export default function CreateProductModal({ isOpen, onClose, onSuccess }: Props) {
  const [form, setForm] = useState(emptyForm);
  const [prices, setPrices] = useState<PriceForm>(emptyPrices);
  const [minMargin, setMinMargin] = useState(1.5);
  const [autoDiscount, setAutoDiscount] = useState<number | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/admin/pricing/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!s) return;
        setMinMargin(s.minMargin);
        setAutoDiscount(s.newProductDiscount);
      })
      .catch(() => {});
  }, [isOpen]);
  const [loading, setLoading] = useState(false);
  const [genericSuggestions, setGenericSuggestions] = useState<string[]>([]);
  const [brandSuggestions, setBrandSuggestions] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/generics").then(res => res.json()).then(setGenericSuggestions).catch(() => {});
    fetch("/api/brands").then(res => res.json()).then(setBrandSuggestions).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.category || !form.image) {
      toast.error("Please fill all required fields");
      return;
    }
    if (parseLimit(form.orderLimit) === null) return void toast.error(LIMIT_ERROR);
    const errs = priceErrors(prices);
    if (errs.length) return void toast.error(errs[0]);
    if (belowMinimum(prices, minMargin) && !confirm(`Sell price is under cost + ${minMargin}% minimum profit. Save anyway?`)) return;

    setLoading(true);
    const toastId = toast.loading("Creating product...");

    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, stock: form.stock === "" ? "0" : form.stock, ...priceBody(prices) }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || d.message || "Failed to create product");
      }

      toast.success("Product created", { id: toastId });
      onSuccess();
      onClose();
      setForm(emptyForm);
      setPrices(emptyPrices);
    } catch (err) {
      toast.error((err as Error).message || "Failed to create product", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="max-h-[80vh] overflow-y-auto p-1"
      >
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Add New Product</h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label>
            <input type="text" name="name" value={form.name} onChange={handleChange} className={inputClass} required />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
            <select name="category" value={form.category} onChange={handleChange} className={inputClass} required>
              {productCategories.map(cat => (
                <option key={cat} value={cat}>{cat.replace(/_/g, " ")}</option>
              ))}
            </select>
          </div>

          {/* Generic */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Generic</label>
            <input
              type="text"
              name="genericName"
              value={form.genericName}
              onChange={handleChange}
              list="generic-suggestions"
              className={inputClass}
              placeholder="Type or select"
            />
            <datalist id="generic-suggestions">
              {genericSuggestions.map(g => <option key={g} value={g} />)}
            </datalist>
          </div>

          {/* Brand */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
            <input
              type="text"
              name="brandName"
              value={form.brandName}
              onChange={handleChange}
              list="brand-suggestions"
              className={inputClass}
              placeholder="Type or select"
            />
            <datalist id="brand-suggestions">
              {brandSuggestions.map(b => <option key={b} value={b} />)}
            </datalist>
          </div>

          {/* Image from Media Library */}
          <ImagePickerField
            label="Product Image"
            required
            value={form.image}
            onChange={(url) => setForm(prev => ({ ...prev, image: url }))}
          />

          <PriceFields
            value={prices}
            onChange={setPrices}
            minMargin={minMargin}
            note={
              autoDiscount != null
                ? `Leave the sell price empty and it is set automatically: MRP − ${autoDiscount}% (never under cost + ${minMargin}%).`
                : "You can leave prices empty and set them later. Without a sell price the product stays hidden from customers."
            }
          />

          {/* Stock (Quantity) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Stock Quantity</label>
            <input type="number" min="0" name="stock" value={form.stock} onChange={handleChange} className={inputClass} />
          </div>

          {/* Order limit */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Order limit</label>
            <input type="number" min="1" max="9999" step="1" name="orderLimit" value={form.orderLimit} onChange={handleChange} className={inputClass} />
            <p className="mt-1 text-xs text-gray-500">The most one shop can order until earlier orders are delivered.</p>
          </div>

          {/* Submit */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white py-3 rounded-lg font-medium shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creating..." : "Create Product"}
          </motion.button>
        </form>
      </motion.div>
    </Modal>
  );
}
