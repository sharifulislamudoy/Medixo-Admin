"use client";

import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import LastCosts, { type LastCost } from "@/components/admin/LastCosts";

interface Supplier {
  id: string;
  name: string;
  shopName: string;
  phone: string;
}

interface ProductOption {
  id: string;
  name: string;
  sku: string;
  mrp: number;
  costPrice: number;
  profitMargin: number;
  costMargin?: number;
  sellPrice: number;
  stock: number;
  nextPurchasePrice?: number;
  lastCosts?: LastCost[];
}

interface PurchaseItem {
  productId: string;
  productName: string;
  productSku: string;
  quantity: number;
  costPrice: number;
  profitMargin: number;
  costMargin: number;
  sellPrice: number;
  totalCost: number;
  mrp: number;
  nextPurchasePrice?: number;
  lastCosts?: LastCost[];
}

const roundToTwo = (num: number): number => {
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export default function EditPurchasePage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"DUE" | "PARTIAL_PAID" | "PAID">("DUE");
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [updateProductDefaults, setUpdateProductDefaults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [filteredProducts, setFilteredProducts] = useState<ProductOption[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  const fetchSuggestions = useCallback(async (term: string) => {
    if (!term || term.trim().length < 2) {
      setFilteredProducts([]);
      return;
    }
    setIsSearching(true);
    try {
      const res = await fetch("/api/products/search-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: term, beforePurchase: id }),
      });
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setFilteredProducts(data.products || []);
    } catch (error) {
      console.error(error);
      toast.error("Search failed");
      setFilteredProducts([]);
    } finally {
      setIsSearching(false);
    }
  }, [id]);

  useEffect(() => {
    fetchSuppliers();
    fetchPurchase();

    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchSuggestions(searchTerm);
    }, 300);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [searchTerm, fetchSuggestions]);

  const fetchSuppliers = async () => {
    const res = await fetch("/api/admin/vendors");
    const data = await res.json();
    setSuppliers(data.suppliers);
  };

  const fetchPurchase = async () => {
    try {
      const res = await fetch(`/api/admin/purchases/${id}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setSelectedSupplier(data.supplierId);
      setPurchaseDate(data.purchaseDate.split("T")[0]);
      setPaymentStatus(data.paymentStatus);
      setPaidAmount(data.paidAmount || 0);
      setNotes(data.notes || "");
      const loadedItems = data.items.map((item: any) => ({
        productId: item.productId,
        productName: item.product.name,
        productSku: item.product.sku,
        quantity: item.quantity,
        costPrice: roundToTwo(item.costPrice),
        profitMargin: item.profitMargin,
        costMargin: item.costMargin ?? item.profitMargin,
        sellPrice: roundToTwo(item.sellPrice),
        totalCost: roundToTwo(item.totalCost),
        mrp: roundToTwo(item.mrp ?? item.product.mrp),
        nextPurchasePrice: item.product.nextPurchasePrice
          ? roundToTwo(item.product.nextPurchasePrice)
          : undefined,
        lastCosts: item.lastCosts,
      }));
      setItems(loadedItems);
    } catch (error) {
      toast.error("Failed to load purchase");
      router.push("/dashboard/admin/list-purchases");
    } finally {
      setFetching(false);
    }
  };

  const addProductFromSuggestion = (product: ProductOption) => {
    if (items.some((item) => item.productId === product.id)) {
      toast.error("Product already added");
      return;
    }
    // starts as what we paid last time
    const costPrice = product.lastCosts?.[0]?.cost ?? product.nextPurchasePrice ?? product.costPrice;
    const profitMargin = product.profitMargin;
    const costMargin = product.costMargin ?? profitMargin;
    const sellPrice = roundToTwo(costPrice * (1 + profitMargin / 100));
    const nextPurchasePrice = roundToTwo(sellPrice * (1 - costMargin / 100));

    setItems([
      ...items,
      {
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        quantity: 1,
        costPrice: roundToTwo(costPrice),
        profitMargin,
        costMargin,
        sellPrice,
        totalCost: roundToTwo(costPrice),
        mrp: product.mrp,
        nextPurchasePrice,
        lastCosts: product.lastCosts,
      },
    ]);
    setSearchTerm("");
    setShowSuggestions(false);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...items];
    let numericValue = parseFloat(value);
    if (isNaN(numericValue)) numericValue = 0;

    if (field === "quantity") {
      updated[index].quantity = Math.floor(numericValue);
    } else if (field === "costPrice") {
      updated[index].costPrice = roundToTwo(numericValue);
    } else if (field === "profitMargin") {
      updated[index].profitMargin = numericValue;
      updated[index].costMargin = numericValue;
    } else if (field === "costMargin") {
      updated[index].costMargin = numericValue;
    } else if (field === "mrp") {
      updated[index].mrp = roundToTwo(numericValue);
    } else if (field === "nextPurchasePrice") {
      updated[index].nextPurchasePrice = roundToTwo(numericValue);
    }

    const { costPrice, profitMargin, costMargin } = updated[index];
    updated[index].sellPrice = roundToTwo(costPrice * (1 + profitMargin / 100));
    updated[index].totalCost = roundToTwo(updated[index].quantity * costPrice);
    updated[index].nextPurchasePrice = roundToTwo(
      updated[index].sellPrice * (1 - costMargin / 100)
    );

    setItems(updated);
  };

  const getTotalAmount = () => {
    return items.reduce((sum, item) => sum + item.totalCost, 0);
  };

  useEffect(() => {
    if (paymentStatus === "PAID") {
      setPaidAmount(getTotalAmount());
    } else if (paymentStatus === "DUE") {
      setPaidAmount(0);
    }
  }, [paymentStatus, items]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) {
      toast.error("Please select a supplier");
      return;
    }
    if (items.length === 0) {
      toast.error("Add at least one product");
      return;
    }
    for (const item of items) {
      if (!item.productId || item.quantity <= 0 || item.costPrice <= 0) {
        toast.error("Please fill all product fields correctly");
        return;
      }
    }

    if (paymentStatus === "PARTIAL_PAID") {
      if (paidAmount <= 0 || paidAmount >= getTotalAmount()) {
        toast.error("Partial paid amount must be greater than 0 and less than total");
        return;
      }
    }

    setLoading(true);
    const toastId = toast.loading("Updating purchase...");
    try {
      const res = await fetch(`/api/admin/purchases/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: selectedSupplier,
          purchaseDate,
          paymentStatus,
          paidAmount: paymentStatus === "DUE" ? 0 : paidAmount,
          notes,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            costPrice: roundToTwo(item.costPrice),
            profitMargin: item.profitMargin,
            costMargin: item.costMargin,
            mrp: roundToTwo(item.mrp),
            nextPurchasePrice: item.nextPurchasePrice
              ? roundToTwo(item.nextPurchasePrice)
              : null,
          })),
          updateProductDefaults,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update");
      }
      toast.success("Purchase updated", { id: toastId });
      router.push("/dashboard/admin/list-purchases");
    } catch (error: any) {
      toast.error(error.message || "Failed to update purchase", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#0F9D8F]"></div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto space-y-6 pb-20"
    >
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Edit Purchase</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Supplier & Basic Info */}
        <div className="bg-white rounded-xl shadow p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Supplier *</label>
              <select
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                required
              >
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shopName || s.name} ({s.phone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Date</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as any)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
              >
                <option value="DUE">Due</option>
                <option value="PARTIAL_PAID">Partial Paid</option>
                <option value="PAID">Paid</option>
              </select>
            </div>
            {paymentStatus === "PARTIAL_PAID" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Paid Amount (৳)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                  placeholder="Enter paid amount"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Due: ৳{getTotalAmount() - paidAmount}
                </p>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
              />
            </div>
          </div>
        </div>

        {/* Products Section */}
        <div className="bg-white rounded-xl shadow p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Products</h2>

          <div className="relative mb-4" ref={searchRef}>
            <input
              type="text"
              placeholder="Search product by name or SKU to add..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
            />
            {isSearching && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-4 text-center text-gray-500">
                Loading suggestions...
              </div>
            )}
            {showSuggestions && !isSearching && filteredProducts.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className="px-4 py-2 hover:bg-gray-100 cursor-pointer flex justify-between items-center"
                    onClick={() => addProductFromSuggestion(product)}
                  >
                    <div>
                      <div className="font-medium text-gray-900">{product.name}</div>
                      <div className="text-xs text-gray-500">SKU: {product.sku} | Stock: {product.stock}</div>
                    </div>
                    <button type="button" className="text-[#0F9D8F] text-sm">+ Add</button>
                  </div>
                ))}
              </div>
            )}
            {showSuggestions && !isSearching && searchTerm.trim().length >= 2 && filteredProducts.length === 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-4 text-center text-gray-500">
                No products found. Try a different search term.
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <ResponsiveTable className="w-full min-w-[900px]">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Product</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Qty</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Cost (৳)</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Margin %</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Cost Margin %</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Sell (৳)</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">MRP (৳)</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Total (৳)</th>
                  <th className="px-2 py-2 text-left text-sm font-medium text-gray-700">Next Purchase (৳)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={idx} className="border-b border-gray-200 align-top">
                    <td className="px-2 py-2">
                      <div className="font-medium text-gray-900">{item.productName}</div>
                      <div className="text-xs text-gray-500">{item.productSku}</div>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min="0"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                        className="w-24 border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.costPrice}
                        onChange={(e) => updateItem(idx, "costPrice", e.target.value)}
                        className="w-28 border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                      />
                      <LastCosts costs={item.lastCosts} />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.profitMargin}
                        onChange={(e) => updateItem(idx, "profitMargin", e.target.value)}
                        className="w-24 border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.costMargin}
                        onChange={(e) => updateItem(idx, "costMargin", e.target.value)}
                        className="w-24 border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                      />
                    </td>
                    <td className="px-2 py-2 text-sm text-gray-900">{item.sellPrice.toFixed(2)}</td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.mrp}
                        onChange={(e) => updateItem(idx, "mrp", e.target.value)}
                        className="w-28 border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none"
                      />
                    </td>
                    <td className="px-2 py-2 text-sm text-gray-900">{item.totalCost.toFixed(2)}</td>
                    <td className="px-2 py-2 text-sm text-gray-900">{item.nextPurchasePrice?.toFixed(2) ?? ""}</td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
          {items.length === 0 && (
            <div className="text-center py-6 text-gray-500">No products added. Search and add products above.</div>
          )}

          <div className="mt-4 text-right font-bold text-lg text-gray-900">
            Total Amount: ৳{getTotalAmount().toFixed(2)}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <input
              type="checkbox"
              id="updateDefaults"
              checked={updateProductDefaults}
              onChange={(e) => setUpdateProductDefaults(e.target.checked)}
              className="rounded border-gray-300 text-[#0F9D8F] focus:ring-[#0F9D8F]"
            />
            <label htmlFor="updateDefaults" className="text-sm text-gray-700">
              Update product's default cost price, profit margin, cost margin & MRP with these values
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-5 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white rounded-lg shadow-md disabled:opacity-50"
          >
            {loading ? "Updating..." : "Update Purchase"}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
