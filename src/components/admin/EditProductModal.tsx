"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Modal from "@/components/ui/Modal";
import toast from "react-hot-toast";
import ImagePickerField from "@/components/media/ImagePickerField";
import { productCategories } from "@/components/admin/CreateProductModal";

interface Product {
  id: string;
  name: string;
  category: string;
  mrp: number;
  generic: { name: string } | null;
  brand: { name: string } | null;
  image: string;
  sellPrice: number;
  costPrice: number;
  profitMargin: number;
  costMargin?: number | null; // Purchase Discount (%)
  stock: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product: Product | null;
}

const inputClass =
  "w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none text-black";

export default function EditProductModal({ isOpen, onClose, onSuccess, product }: Props) {
  const [form, setForm] = useState({
    name: "",
    category: "MEDICINE",
    mrp: "",
    genericName: "",
    brandName: "",
    image: "",
    costPrice: "",
    profitMargin: "",
    costMargin: "", // Purchase Discount (%)
    stock: "0",
  });

  const [loading, setLoading] = useState(false);
  const [genericSuggestions, setGenericSuggestions] = useState<string[]>([]);
  const [brandSuggestions, setBrandSuggestions] = useState<string[]>([]);

  const computedSellPrice = (): string => {
    const cost = parseFloat(form.costPrice);
    const margin = parseFloat(form.profitMargin);
    if (isNaN(cost) || isNaN(margin)) return "0.00";
    // Cost 0 = cost not known yet: the backend keeps the current sell price
    if (cost <= 0) return (product?.sellPrice ?? 0).toFixed(2);
    return (cost * (1 + margin / 100)).toFixed(2);
  };

  // (MRP - Cost) / MRP x 100
  const suggestedPurchaseDiscount = (): string | null => {
    const cost = parseFloat(form.costPrice);
    const mrp = parseFloat(form.mrp);
    if (isNaN(cost) || isNaN(mrp) || mrp <= 0 || cost <= 0) return null;
    return (((mrp - cost) / mrp) * 100).toFixed(2);
  };

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name,
        category: product.category,
        mrp: product.mrp.toString(),
        genericName: product.generic?.name || "",
        brandName: product.brand?.name || "",
        image: product.image,
        costPrice: product.costPrice.toString(),
        profitMargin: product.profitMargin.toString(),
        costMargin: product.costMargin != null ? product.costMargin.toString() : "",
        stock: (product.stock ?? 0).toString(),
      });
    }
  }, [product]);

  useEffect(() => {
    fetch("/api/generics").then(res => res.json()).then(setGenericSuggestions).catch(() => {});
    fetch("/api/brands").then(res => res.json()).then(setBrandSuggestions).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.category || !form.mrp || !form.image || !form.costPrice || !form.profitMargin) {
      toast.error("Please fill all required fields");
      return;
    }

    setLoading(true);
    const toastId = toast.loading("Updating product...");

    try {
      const res = await fetch(`/api/admin/products/${product!.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, stock: form.stock === "" ? "0" : form.stock }),
      });

      if (!res.ok) throw new Error("Failed to update");

      toast.success("Product updated", { id: toastId });
      onSuccess();
      onClose();
    } catch {
      toast.error("Failed to update product", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  if (!product) return null;

  const discountHint = suggestedPurchaseDiscount();

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="max-h-[80vh] overflow-y-auto p-1"
      >
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Edit Product</h2>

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

          {/* MRP */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">MRP *</label>
            <input type="number" step="any" min="0" name="mrp" value={form.mrp} onChange={handleChange} className={inputClass} required />
          </div>

          {/* Generic */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Generic</label>
            <input
              type="text"
              name="genericName"
              value={form.genericName}
              onChange={handleChange}
              list="generic-suggestions-edit"
              className={inputClass}
              placeholder="Type or select"
            />
            <datalist id="generic-suggestions-edit">
              {genericSuggestions.map(g => <option key={g} value={g} />)}
            </datalist>
          </div>

          {/* Brand */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
            <input
              type="text"
              name="brandName"
              value={form.brandName}
              onChange={handleChange}
              list="brand-suggestions-edit"
              className={inputClass}
              placeholder="Type or select"
            />
            <datalist id="brand-suggestions-edit">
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

          {/* Cost Price */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price *</label>
            <input type="number" step="any" min="0" name="costPrice" value={form.costPrice} onChange={handleChange} className={inputClass} required />
          </div>

          {/* Profit Margin */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Profit Margin (%) *</label>
            <input type="number" step="any" min="0" name="profitMargin" value={form.profitMargin} onChange={handleChange} className={inputClass} required />
          </div>

          {/* Purchase Discount (stored as costMargin) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Discount (%)</label>
            <input
              type="number"
              step="any"
              min="0"
              name="costMargin"
              value={form.costMargin}
              onChange={handleChange}
              className={inputClass}
              placeholder="Optional, defaults to profit margin if empty"
            />
            {discountHint && discountHint !== form.costMargin && (
              <button
                type="button"
                onClick={() => setForm(prev => ({ ...prev, costMargin: discountHint }))}
                className="mt-1 text-xs text-[#156A98] hover:underline"
              >
                From MRP & Cost: {discountHint}% — use this
              </button>
            )}
          </div>

          {/* Computed Sell Price (read-only) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Sell Price (auto)</label>
            <div className="w-full border border-gray-200 bg-gray-50 rounded-lg px-4 py-2 text-gray-700">
              ৳ {computedSellPrice()}
            </div>
          </div>

          {/* Stock (Quantity) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Stock Quantity</label>
            <input type="number" min="0" name="stock" value={form.stock} onChange={handleChange} className={inputClass} />
          </div>

          {/* Submit */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white py-3 rounded-lg font-medium shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Updating..." : "Update Product"}
          </motion.button>
        </form>
      </motion.div>
    </Modal>
  );
}
