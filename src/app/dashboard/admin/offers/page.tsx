"use client";
// Admin > Personal offers: discounts given to one shop (better order % for some days, or extra % on products).
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import OfferForm from "@/components/admin/OfferForm";
import CustomerDetail from "@/components/admin/CustomerDetail";

type Offer = {
  id: string;
  kind: "ORDER" | "PRODUCT";
  percent: number;
  minAmount: number | null;
  startsAt: string;
  endsAt: string;
  oneTime: boolean;
  usedAt: string | null;
  note: string | null;
  createdAt: string;
  status: "ACTIVE" | "UPCOMING" | "USED" | "ENDED" | "CANCELLED";
  orders: number;
  products: { id: string; name: string }[];
  user: { id: string; name: string; shopName: string | null; phone: string };
};

const STATUS: Record<Offer["status"], string> = {
  ACTIVE: "bg-green-100 text-green-800",
  UPCOMING: "bg-sky-100 text-sky-800",
  USED: "bg-indigo-100 text-indigo-800",
  ENDED: "bg-gray-100 text-gray-600",
  CANCELLED: "bg-red-100 text-red-700",
};
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
// endsAt is the start of the day after the last day
const lastDay = (iso: string) => day(new Date(new Date(iso).getTime() - 1).toISOString());
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function OffersPage() {
  const [filter, setFilter] = useState<"ACTIVE" | "UPCOMING" | "USED" | "ENDED" | "CANCELLED" | "ALL">("ACTIVE");
  const [list, setList] = useState<Offer[] | null>(null);
  const [openShop, setOpenShop] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/offers?status=${filter}`, { cache: "no-store" });
    if (r.ok) setList(await r.json());
  }, [filter]);
  useEffect(() => void load(), [load]);

  const cancel = async (o: Offer) => {
    if (!confirm(`Cancel this ${o.percent}% offer for ${o.user.shopName || o.user.name}? Orders already processed keep it.`)) return;
    const r = await fetch(`/api/admin/offers/${o.id}/cancel`, { method: "POST" });
    if (!r.ok) return toast.error("Could not cancel");
    toast.success("Offer cancelled");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Personal offers</h1>
        <p className="text-sm text-gray-500">
          A discount for one shop, e.g. after a phone call: &quot;order today or tomorrow and get 2% instead of 1%&quot;, or &quot;+3% on these products&quot;. It counts for orders the shop places on
          those days and is applied when the order is processed. The shop sees its offers in the app.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <section className="h-fit rounded-xl bg-white p-5 shadow">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">Give an offer</h2>
          <OfferForm onDone={() => (setFilter("ACTIVE"), load())} />
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(["ACTIVE", "UPCOMING", "USED", "ENDED", "CANCELLED", "ALL"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full border px-3 py-1.5 text-sm ${filter === f ? "border-[#0F9D8F] bg-[#0F9D8F] text-white" : "border-gray-300 bg-white text-gray-700"}`}
              >
                {f[0] + f.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <div className="overflow-hidden rounded-xl bg-white shadow">
            {!list ? (
              <p className="p-10 text-center text-gray-400">Loading…</p>
            ) : list.length === 0 ? (
              <p className="p-10 text-center text-gray-500">No offers here.</p>
            ) : (
              <ul className="divide-y">
                {list.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => setOpenShop(o.user.id)} className="font-semibold text-[#156A98] hover:underline">
                          {o.user.shopName || o.user.name}
                        </button>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[o.status]}`}>{o.status.toLowerCase()}</span>
                      </div>
                      <p className="mt-1 text-gray-900">
                        <b>{o.percent}%</b>{" "}
                        {o.kind === "ORDER" ? (
                          <>order discount{o.minAmount ? ` on orders above ${tk(o.minAmount)}` : ""}{o.oneTime ? " · one order" : ""}</>
                        ) : (
                          <>extra on {o.products.map((p) => p.name).join(", ")}</>
                        )}
                      </p>
                      <p className="text-xs text-gray-500">
                        Orders placed {day(o.startsAt)}
                        {lastDay(o.endsAt) !== day(o.startsAt) ? ` – ${lastDay(o.endsAt)}` : ""} · used on {o.orders} order(s)
                        {o.note ? ` · ${o.note}` : ""}
                      </p>
                    </div>
                    {(o.status === "ACTIVE" || o.status === "UPCOMING") && (
                      <button onClick={() => cancel(o)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
                        Cancel
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <CustomerDetail id={openShop} onClose={() => setOpenShop(null)} onChanged={() => void load()} />
    </div>
  );
}
