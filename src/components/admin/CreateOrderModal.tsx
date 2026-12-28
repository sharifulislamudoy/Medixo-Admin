"use client";
// Admin places an order for a shop (the shop phoned, or could not order itself).
// It goes straight to PROCESSING and joins the shop's processing invoice; the order list marks it "by admin".
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { dhakaDay, type Slot } from "@/lib/delivery-slot";
import { Minus, Plus, Search, Store, Trash2, X } from "lucide-react";

type Shop = { id: string; name: string; shopName: string | null; phone: string; address: string; deliveryCode: { code: string } | null };
type Product = { id: string; name: string; sku: string | null; sellPrice: number };
type Line = Product & { quantity: number };
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const box = "w-full rounded-lg border border-gray-300 px-3 py-2 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30";

function useSearch<T>(path: (q: string) => string, pick: (d: any) => T[], q: string) {
  const [list, setList] = useState<T[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) {
      setList([]);
      return;
    }
    const c = new AbortController();
    const t = setTimeout(() => {
      fetch(path(q.trim()), { signal: c.signal, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setList(pick(d)))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return list;
}

export default function CreateOrderModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [shopQ, setShopQ] = useState("");
  const [shop, setShop] = useState<Shop | null>(null);
  const [prodQ, setProdQ] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState(dhakaDay());
  const [slot, setSlot] = useState<Slot | null>(null);
  const shops = useSearch<Shop>((q) => `/api/admin/orders/customer-search?q=${encodeURIComponent(q)}`, (d) => d, shopQ);
  const products = useSearch<Product>((q) => `/api/admin/products/search?search=${encodeURIComponent(q)}`, (d) => d.products ?? [], prodQ);
  const total = lines.reduce((s, l) => s + l.sellPrice * l.quantity, 0);

  const add = (p: Product) => {
    setLines((ls) => (ls.some((l) => l.id === p.id) ? ls.map((l) => (l.id === p.id ? { ...l, quantity: l.quantity + 1 } : l)) : [...ls, { ...p, quantity: 1 }]));
    setProdQ("");
  };
  const qty = (id: string, n: number) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, quantity: Math.max(1, Math.floor(n) || 1) } : l)));

  const create = async () => {
    if (!shop) return toast.error("Choose the shop");
    if (!lines.length) return toast.error("Add at least one product");
    if (!day || !slot) return toast.error("Choose the delivery date, and Morning or Evening");
    setBusy(true);
    try {
      const r = await fetch("/api/admin/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: shop.id, items: lines.map((l) => ({ id: l.id, quantity: l.quantity })), deliveryDay: day, deliverySlot: slot }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || d.error || "Could not create the order");
      toast.success(`Order #${d.invoiceNo} created in Processing${d.merged ? " (joined the shop's processing invoice)" : ""}`);
      onCreated();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the order");
    } finally {
      setBusy(false);
    }
  };

  const body = (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-gray-800">Create an order for a shop</h3>
            <p className="text-sm text-gray-600">It goes straight to Processing, at today&apos;s prices, marked &quot;by admin&quot;.</p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="space-y-5 px-6 py-5">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Shop</label>
            {shop ? (
              <div className="flex items-start justify-between gap-3 rounded-lg border border-[#0F9D8F]/40 bg-[#0F9D8F]/5 p-3 text-sm">
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-gray-900">
                    <Store size={15} /> {shop.shopName || shop.name}
                  </div>
                  <div className="text-gray-600">
                    {shop.name} · {shop.phone}
                    {shop.deliveryCode ? ` · Route ${shop.deliveryCode.code}` : ""}
                  </div>
                  <div className="text-xs text-gray-500">{shop.address}</div>
                </div>
                <button onClick={() => setShop(null)} className="text-sm text-[#156A98] hover:underline">
                  Change
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search size={16} className="absolute left-3 top-3 text-gray-400" />
                <input autoFocus className={`${box} pl-9`} placeholder="Shop name, owner or phone" value={shopQ} onChange={(e) => setShopQ(e.target.value)} />
                {shops.length > 0 && (
                  <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-white shadow-lg">
                    {shops.map((s) => (
                      <li key={s.id}>
                        <button onClick={() => { setShop(s); setShopQ(""); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50">
                          <div className="font-medium text-gray-900">{s.shopName || s.name}</div>
                          <div className="text-xs text-gray-500">
                            {s.name} · {s.phone}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Products</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-gray-400" />
              <input className={`${box} pl-9`} placeholder="Search a product to add" value={prodQ} onChange={(e) => setProdQ(e.target.value)} />
              {products.length > 0 && (
                <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-white shadow-lg">
                  {products.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => add(p)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50">
                        <span className="text-gray-900">{p.name}</span>
                        <span className="font-medium text-[#0F9D8F]">{tk(p.sellPrice)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {lines.length > 0 && (
              <ResponsiveTable className="mt-3 w-full text-sm">
                <tbody className="divide-y">
                  {lines.map((l) => (
                    <tr key={l.id} className="text-gray-700">
                      <td className="py-2 pr-2">{l.name}</td>
                      <td className="py-2 pr-2 text-right text-gray-500">{tk(l.sellPrice)}</td>
                      <td className="py-2 pr-2">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => qty(l.id, l.quantity - 1)} className="rounded border p-1 hover:bg-gray-50" aria-label="Less">
                            <Minus size={13} />
                          </button>
                          <input className="w-14 rounded border px-1 py-0.5 text-center text-black" type="number" min={1} value={l.quantity} onChange={(e) => qty(l.id, Number(e.target.value))} />
                          <button onClick={() => qty(l.id, l.quantity + 1)} className="rounded border p-1 hover:bg-gray-50" aria-label="More">
                            <Plus size={13} />
                          </button>
                        </div>
                      </td>
                      <td className="w-24 py-2 pr-2 text-right font-medium text-gray-900">{tk(l.sellPrice * l.quantity)}</td>
                      <td className="w-8 py-2 text-right">
                        <button onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            )}
          </div>
        </div>
        <div className="px-6 pb-5">
          <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="order-delivery-day">Delivery</label>
          <div className="flex flex-wrap gap-2">
            <input id="order-delivery-day" type="date" min={dhakaDay()} value={day} onChange={(e) => setDay(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F]" />
            {(["MORNING", "EVENING"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={slot === s}
                onClick={() => setSlot(s)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium ${slot === s ? "border-[#0F9D8F] bg-[#0F9D8F]/10 text-[#0B7A6F]" : "border-gray-300 text-gray-700 hover:bg-gray-50"}`}
              >
                {s === "MORNING" ? "Morning" : "Evening"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t px-6 py-4">
          <span className="text-sm text-gray-600">
            {lines.length} product{lines.length === 1 ? "" : "s"} · <b className="text-gray-900">{tk(total)}</b>
            <span className="text-xs"> (offers are added in Processing)</span>
          </span>
          <button onClick={create} disabled={busy} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-5 py-2 font-semibold text-white disabled:opacity-50">
            {busy ? "Creating…" : "Create order"}
          </button>
        </div>
      </div>
    </div>
  );
  return typeof document === "undefined" ? null : createPortal(body, document.body);
}
