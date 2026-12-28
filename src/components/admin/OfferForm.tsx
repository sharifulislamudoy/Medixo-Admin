"use client";
// Give one shop a personal offer (e.g. after a phone call):
//   Better order discount   "order today or tomorrow and get 2% instead of 1%"
//   Extra on products       "+3% on these products"
// Counts for orders the shop PLACES in the chosen days; applied when the order is processed.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { BadgePercent, PackagePlus, Search, X } from "lucide-react";

type Shop = { id: string; name: string; shopName: string | null; phone: string };
type Product = { id: string; name: string; sellPrice: number; brand: { name: string } | null };

const dhaka = (plusDays = 0) => new Date(Date.now() + 6 * 3600e3 + plusDays * 864e5).toISOString().slice(0, 10);
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function OfferForm({ shop: fixedShop, onDone }: { shop?: Shop | null; onDone?: () => void }) {
  const [shop, setShop] = useState<Shop | null>(fixedShop ?? null);
  const [shopQ, setShopQ] = useState("");
  const [shops, setShops] = useState<Shop[]>([]);
  const [kind, setKind] = useState<"ORDER" | "PRODUCT">("ORDER");
  const [percent, setPercent] = useState("2");
  const [minAmount, setMinAmount] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [prodQ, setProdQ] = useState("");
  const [found, setFound] = useState<Product[]>([]);
  const [fromDay, setFromDay] = useState(dhaka());
  const [toDay, setToDay] = useState(dhaka(1));
  const [oneTime, setOneTime] = useState(true);
  const [note, setNote] = useState("");
  const [normal, setNormal] = useState<{ orderOfferMin: number; orderOfferPercent: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setNormal)
      .catch(() => {});
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setShop(fixedShop ?? null), [fixedShop?.id]);

  // shop search
  useEffect(() => {
    if (fixedShop || shopQ.trim().length < 2) return setShops([]);
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/customers/insights?q=${encodeURIComponent(shopQ.trim())}&sort=shopName&dir=asc`, { cache: "no-store" });
      if (r.ok) setShops(((await r.json()).customers as Shop[]).slice(0, 8));
    }, 250);
    return () => clearTimeout(t);
  }, [shopQ, fixedShop?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // product search
  useEffect(() => {
    if (kind !== "PRODUCT" || prodQ.trim().length < 2) return setFound([]);
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/offer-products?q=${encodeURIComponent(prodQ.trim())}`, { cache: "no-store" });
      if (r.ok) setFound(await r.json());
    }, 250);
    return () => clearTimeout(t);
  }, [prodQ, kind]);

  const presets = useMemo(
    () => [
      { label: "Today", from: dhaka(), to: dhaka() },
      { label: "Today + tomorrow", from: dhaka(), to: dhaka(1) },
      { label: "Tomorrow", from: dhaka(1), to: dhaka(1) },
      { label: "7 days", from: dhaka(), to: dhaka(6) },
    ],
    [],
  );

  const save = async () => {
    if (!shop) return toast.error("Choose a shop");
    if (kind === "PRODUCT" && !products.length) return toast.error("Pick at least one product");
    setBusy(true);
    const r = await fetch("/api/admin/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: shop.id,
        kind,
        percent: Number(percent),
        minAmount: kind === "ORDER" && minAmount !== "" ? Number(minAmount) : null,
        productIds: products.map((p) => p.id),
        fromDay,
        toDay,
        oneTime: kind === "ORDER" ? oneTime : false,
        note,
      }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast.error(d.message || "Could not save");
    toast.success(`Offer given to ${shop.shopName || shop.name}`);
    setProducts([]);
    setNote("");
    if (!fixedShop) setShop(null);
    onDone?.();
  };

  const opt = (on: boolean) =>
    `flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium ${on ? "border-[#0F9D8F] bg-[#0F9D8F] text-white" : "border-gray-300 bg-white text-gray-700 hover:border-[#0F9D8F]"}`;

  return (
    <div className="space-y-4 text-sm">
      {!fixedShop && (
        <div>
          <label className="mb-1 block font-medium text-gray-700">Shop</label>
          {shop ? (
            <div className="flex items-center justify-between rounded-lg border border-[#0F9D8F] bg-[#0F9D8F]/5 px-3 py-2">
              <span className="text-gray-900">
                <b>{shop.shopName || shop.name}</b> · {shop.phone}
              </span>
              <button onClick={() => setShop(null)} className="text-gray-400 hover:text-gray-700" aria-label="Change shop">
                <X size={16} />
              </button>
            </div>
          ) : (
            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
              <input value={shopQ} onChange={(e) => setShopQ(e.target.value)} placeholder="Search shop, name or phone" className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-black" />
              {shops.length > 0 && (
                <div className="absolute z-10 mt-1 w-full rounded-lg border bg-white py-1 shadow-lg">
                  {shops.map((s) => (
                    <button key={s.id} onClick={() => (setShop(s), setShopQ(""), setShops([]))} className="block w-full px-3 py-2 text-left hover:bg-gray-50">
                      <span className="font-medium text-gray-900">{s.shopName || s.name}</span> <span className="text-gray-500">· {s.phone}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={() => setKind("ORDER")} className={opt(kind === "ORDER")}>
          <BadgePercent size={16} /> Better order discount
        </button>
        <button type="button" onClick={() => setKind("PRODUCT")} className={opt(kind === "PRODUCT")}>
          <PackagePlus size={16} /> Extra on products
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block font-medium text-gray-700">{kind === "ORDER" ? "Order discount" : "Extra discount"}</span>
          <span className="flex items-center gap-1 text-gray-700">
            <input type="number" min="0.1" max="50" step="0.1" value={percent} onChange={(e) => setPercent(e.target.value)} className="w-24 rounded-lg border border-gray-300 px-3 py-2 text-black" /> %
          </span>
        </label>
        {kind === "ORDER" && (
          <label className="block">
            <span className="mb-1 block font-medium text-gray-700">Order above</span>
            <span className="flex items-center gap-1 text-gray-700">
              ৳ <input type="number" min="0" step="1" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} placeholder="no minimum" className="w-32 rounded-lg border border-gray-300 px-3 py-2 text-black" />
            </span>
          </label>
        )}
      </div>
      {kind === "ORDER" && normal && (
        <p className="text-xs text-gray-500">
          Normal offer: {normal.orderOfferPercent}% on orders above {tk(normal.orderOfferMin)}. This one replaces it when it is better, on top of the monthly offer.
        </p>
      )}
      {kind === "PRODUCT" && (
        <div>
          <span className="mb-1 block font-medium text-gray-700">Products</span>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
            <input value={prodQ} onChange={(e) => setProdQ(e.target.value)} placeholder="Search product, generic or company" className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-black" />
            {found.length > 0 && (
              <div className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border bg-white py-1 shadow-lg">
                {found.map((p) => (
                  <button
                    key={p.id}
                    disabled={products.some((x) => x.id === p.id)}
                    onClick={() => (setProducts([...products, p]), setProdQ(""), setFound([]))}
                    className="flex w-full justify-between px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-40"
                  >
                    <span className="text-gray-900">{p.name}</span>
                    <span className="text-gray-500">
                      {p.brand?.name} · {tk(p.sellPrice)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {products.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {products.map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-[#0F9D8F]/10 px-2.5 py-1 text-xs text-[#0b5d55]">
                  {p.name}
                  <button onClick={() => setProducts(products.filter((x) => x.id !== p.id))} aria-label="Remove">
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div>
        <span className="mb-1 block font-medium text-gray-700">For orders placed on</span>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => (setFromDay(p.from), setToDay(p.to))}
              className={`rounded-full border px-3 py-1 text-xs ${fromDay === p.from && toDay === p.to ? "border-[#0F9D8F] bg-[#0F9D8F] text-white" : "border-gray-300 text-gray-700"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-gray-600">
          <input type="date" value={fromDay} min={dhaka()} onChange={(e) => e.target.value && setFromDay(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5 text-black" />
          to
          <input type="date" value={toDay} min={fromDay} onChange={(e) => e.target.value && setToDay(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5 text-black" />
        </div>
      </div>

      {kind === "ORDER" && (
        <label className="flex items-center gap-2 text-gray-700">
          <input type="checkbox" checked={oneTime} onChange={(e) => setOneTime(e.target.checked)} className="h-4 w-4 accent-[#0F9D8F]" />
          Only one order (the first one placed in these days)
        </label>
      )}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note, e.g. phone call with owner (optional)" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-black" />

      <button onClick={save} disabled={busy || !shop} className="w-full rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] py-2.5 font-semibold text-white disabled:opacity-40">
        {busy ? "Saving…" : `Give ${percent || 0}% ${kind === "ORDER" ? "order discount" : "extra on products"}`}
      </button>
    </div>
  );
}
