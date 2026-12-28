'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { isExternalImage } from "@/lib/image-src";
import Modal from '@/components/ui/Modal';
import { Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import debounce from 'lodash.debounce';

interface OrderItem {
  id: string;
  productId: string;
  product: {
    name: string;
    image: string;
    sku: string;
  };
  quantity: number;
  price: number;
  shortQuantity?: number;
  missingQuantity?: number;
  returnedQuantity?: number;
  faultReturnQuantity?: number;
  /** personal product offer on this line */
  extraDiscountPercent?: number;
}

interface Order {
  id: string;
  invoiceNo: string;
  items: OrderItem[];
  totalAmount: number;
  paymentStatus?: string;
  status?: string;
}

interface ProductSearchResult {
  id: string;
  name: string;
  image: string;
  sku: string;
  sellPrice: number;
}

/** Same numbers the server saves (worked out on the server) */
interface Invoice {
  gross: number;
  ourSide: number;
  customerReturns: number;
  billed: number;
  offerBase: number;
  offerApplies: boolean;
  /** the order's own offer minimum */
  offerMin: number;
  offerDiscount: number;
  bonusDiscount: number;
  personalDiscount?: number;
  extraDiscount: number;
  discount: number;
  total: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  onSuccess: () => void;
}

type Field = 'quantity' | 'shortQuantity' | 'missingQuantity' | 'returnedQuantity' | 'faultReturnQuantity';
const OUTCOMES: { field: Field; label: string; hint: string }[] = [
  { field: 'shortQuantity', label: 'Not found', hint: 'Could not buy it (our side: offer stays)' },
  { field: 'missingQuantity', label: 'Missing', hint: 'Left out while packing (our side: offer stays)' },
  { field: 'faultReturnQuantity', label: 'Return (our mistake)', hint: 'Wrong item, damaged, near expiry (offer stays)' },
  { field: 'returnedQuantity', label: 'Return (customer)', hint: "Customer didn't want it (no offer on it)" },
];

const n = (v: number | undefined) => v ?? 0;
const taka = (v: number) => `৳${v.toFixed(2)}`;
const lineValue = (price: number, qty: number) => (Math.round(price * 100) * qty) / 100;

export default function EditOrderModal({ isOpen, onClose, order, onSuccess }: Props) {
  const [items, setItems] = useState<OrderItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<ProductSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ before: Invoice; invoice: Invoice } | null>(null);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    if (order) setItems(order.items);
  }, [order]);

  const payload = items.map((i) => ({
    productId: i.productId,
    quantity: i.quantity,
    shortQuantity: n(i.shortQuantity),
    missingQuantity: n(i.missingQuantity),
    returnedQuantity: n(i.returnedQuantity),
    faultReturnQuantity: n(i.faultReturnQuantity),
  }));
  const payloadKey = JSON.stringify(payload);

  // Server calculates the new total (offer rule included) while you edit
  useEffect(() => {
    if (!order || items.length === 0) return;
    const handler = debounce(async () => {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: JSON.parse(payloadKey), preview: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPreview(data);
        setPreviewError('');
      } else setPreviewError(data.error || 'Check the numbers');
    }, 300);
    handler();
    return () => handler.cancel();
  }, [order, payloadKey, items.length]);

  // Debounced search
  useEffect(() => {
    const handler = debounce(async () => {
      if (!searchTerm.trim()) {
        setSearchResults([]);
        return;
      }
      setSearching(true);
      try {
        const res = await fetch(`/api/products/search?search=${encodeURIComponent(searchTerm)}`);
        const data = await res.json();
        setSearchResults(data.products || []);
      } catch (error) {
        console.error('Search failed', error);
      } finally {
        setSearching(false);
      }
    }, 300);
    handler();
    return () => handler.cancel();
  }, [searchTerm]);

  const addOrUpdateItem = (product: ProductSearchResult) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          id: '',
          productId: product.id,
          product: { name: product.name, image: product.image, sku: product.sku },
          quantity: 1,
          price: product.sellPrice, // new line: today's price (existing lines keep their price)
        },
      ];
    });
    setSearchTerm('');
    setSearchResults([]);
  };

  const setField = (productId: string, field: Field, value: number) => {
    const v = Math.max(field === 'quantity' ? 1 : 0, Math.floor(Number.isFinite(value) ? value : 0));
    setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, [field]: v } : i)));
  };

  // "Not found" for the whole line: keeps the line on the invoice so the offer and the record stay right
  const markNotFound = (item: OrderItem) =>
    setField(
      item.productId,
      'shortQuantity',
      item.quantity - n(item.missingQuantity) - n(item.returnedQuantity) - n(item.faultReturnQuantity),
    );

  const removeLine = (productId: string) => {
    if (!confirm("Remove this product from the order? Use this only if the customer asked to remove it. If we couldn't buy it, use \"Not found\" instead.")) return;
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleSave = async () => {
    if (!order) return;
    if (items.length === 0) {
      toast.error('Order must have at least one item');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update');
      if (data.refund > 0) toast.success(`Order updated. The shop has now paid ${taka(data.refund)} more than everything delivered: give it back, or keep it as advance.`, { duration: 9000 });
      else if (data.customerDue > 0) toast.success(`Order updated. The shop now owes ${taka(data.customerDue)} in total.`, { duration: 6000 });
      else toast.success('Order updated');
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  if (!order) return null;
  const inv = preview?.invoice;

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="max-h-[85vh] overflow-y-auto p-1"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800">Edit Order #{order.invoiceNo}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X size={24} />
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative mb-6">
          <input
            type="text"
            placeholder="Add a product: search by name or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full border border-gray-300 rounded-lg pl-10 pr-4 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none text-black"
          />
          <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
          {searching && (
            <div className="absolute right-3 top-2.5">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-[#0F9D8F]"></div>
            </div>
          )}
          {searchResults.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {searchResults.map((product) => (
                <div
                  key={product.id}
                  onClick={() => addOrUpdateItem(product)}
                  className="flex items-center gap-3 p-2 hover:bg-gray-50 cursor-pointer"
                >
                  <div className="relative w-8 h-8 flex-shrink-0">
                    <Image src={product.image} unoptimized={isExternalImage(product.image)} alt={product.name} fill className="object-contain rounded" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{product.name}</p>
                    <p className="text-xs text-gray-500">SKU: {product.sku}</p>
                  </div>
                  <div className="text-sm font-semibold text-[#0F9D8F]">৳{product.sellPrice}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lines */}
        <div className="space-y-3">
          {items.map((item) => {
            const kept =
              item.quantity - n(item.shortQuantity) - n(item.missingQuantity) - n(item.returnedQuantity) - n(item.faultReturnQuantity);
            return (
              <div key={item.productId} className={`rounded-lg border p-3 ${kept < 0 ? 'border-red-400 bg-red-50' : 'border-gray-200'}`}>
                <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
                  <div className="relative w-12 h-12 flex-shrink-0">
                    <Image src={item.product.image} unoptimized={isExternalImage(item.product.image)} alt={item.product.name} fill className="object-contain rounded" />
                  </div>
                  <div className="min-w-0 flex-[1_1_calc(100%-3.75rem)] sm:flex-1">
                    <p className="font-medium text-gray-800 break-words">
                      {item.product.name}
                      {(item.extraDiscountPercent ?? 0) > 0 && (
                        <span className="ml-1.5 rounded bg-green-100 px-1.5 text-[11px] font-semibold text-green-700" title="personal product offer">
                          +{item.extraDiscountPercent}% off
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500">
                      {taka(item.price)} each{item.id ? ' (price locked from the order)' : ' (new line: today’s price)'}
                    </p>
                  </div>
                  <label className="mr-auto text-xs text-gray-600 sm:mr-0">
                    Ordered
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => setField(item.productId, 'quantity', Number(e.target.value))}
                      className="ml-1 w-16 rounded border border-gray-300 px-2 py-1 text-black"
                    />
                  </label>
                  <button onClick={() => removeLine(item.productId)} className="text-gray-400 hover:text-red-600" title="Customer asked to remove">
                    <Trash2 size={18} />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {OUTCOMES.map(({ field, label, hint }) => (
                    <label key={field} className="text-xs text-gray-600" title={hint}>
                      {label}
                      <input
                        type="number"
                        min={0}
                        value={n(item[field])}
                        onChange={(e) => setField(item.productId, field, Number(e.target.value))}
                        className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-black"
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    onClick={() => markNotFound(item)}
                    className="rounded border border-orange-300 px-2 py-1 text-orange-700 hover:bg-orange-50"
                  >
                    Mark all not found
                  </button>
                  <span className={kept < 0 ? 'font-semibold text-red-600' : 'text-gray-600'}>
                    Customer keeps {kept} → <span className="font-semibold text-[#0F9D8F]">{taka(lineValue(item.price, Math.max(0, kept)))}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Totals from the server */}
        <div className="border-t mt-6 pt-4 space-y-1 text-sm">
          {previewError ? (
            <p className="text-red-600">{previewError}</p>
          ) : inv ? (
            <>
              <Row label="Ordered" value={taka(inv.gross)} />
              {inv.ourSide > 0 && <Row label="Not found / missing / our-mistake returns" value={`−${taka(inv.ourSide)}`} />}
              {inv.customerReturns > 0 && <Row label="Customer returns" value={`−${taka(inv.customerReturns)}`} />}
              {inv.offerDiscount > 0 && <Row label="Offer" value={`−${taka(inv.offerDiscount)}`} />}
              {(inv.personalDiscount ?? 0) > 0 && <Row label="Personal offer (after the offer)" value={`−${taka(inv.personalDiscount ?? 0)}`} />}
              {inv.bonusDiscount > 0 && <Row label="Monthly offer" value={`−${taka(inv.bonusDiscount)}`} />}
              {inv.extraDiscount > 0 && <Row label="Personal product offer" value={`−${taka(inv.extraDiscount)}`} />}
              {preview!.before.offerApplies && !inv.offerApplies && (
                <p className="text-xs text-amber-700">
                  Customer returns bring the order to {taka(inv.offerMin)} or less (ordered − customer returns = {taka(inv.offerBase)}), so the offer is removed.
                </p>
              )}
              <div className="flex justify-between font-bold text-lg pt-1">
                <span className="text-black">Customer pays</span>
                <span className="text-[#0F9D8F]">{taka(inv.total)}</span>
              </div>
              {Math.abs(inv.total - preview!.before.total) > 0.004 && (
                <p className="text-xs text-gray-500">
                  Was {taka(preview!.before.total)}
                  {order.status === 'DELIVERED' && ' · the shop\'s due changes by the difference automatically'}
                </p>
              )}
            </>
          ) : (
            <p className="text-gray-500">Calculating…</p>
          )}
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600 transition">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !!previewError}
            className="flex-1 bg-[#0F9D8F] text-white py-2 rounded-lg hover:bg-[#0c7d72] transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </motion.div>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-black">{label}</span>
      <span className="text-gray-600">{value}</span>
    </div>
  );
}
