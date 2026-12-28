"use client";
// One shop: due / advance, record a bank or cash payment, month-by-month and day-by-day totals
// side by side, every payment (with who took it) and every order with how much of it is paid.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Trash2, X } from "lucide-react";
import ReceivePayment from "@/components/admin/ReceivePayment";
import MoneyStatement from "@/components/admin/MoneyStatement";
import OfferForm from "@/components/admin/OfferForm";
import CustomerMarketerCard from "@/components/admin/CustomerMarketerCard";
import ShopLocationCard from "@/components/admin/ShopLocationCard";
import { TierBadge } from "@/lib/tiers";

type TierInfo = {
  tier: string;
  lastMonth: { month: string; tier: string };
  thisMonth: { month: string; tier: string; total: number; target: number; orderDays: number; fullDays: number; requiredDays: number; missedDays: number };
  next: { tier: string; needs: string[] } | null;
};
type ShopOffer = { id: string; kind: "ORDER" | "PRODUCT"; percent: number; status: string; startsAt: string; endsAt: string; products: { name: string }[]; oneTime: boolean };

type Detail = {
  user: { id: string; name: string; shopName: string | null; phone: string; email: string; address: string; createdAt: string };
  account: { billed: number; paid: number; due: number };
  stats: {
    month: { month: string; total: number; orders: number; rank: number | null; shops: number };
    months: { month: string; total: number; orders: number }[];
    days: { date: string; total: number; orders: number }[];
    points: number;
    lifetime: number;
    inProgress: { orders: number; total: number };
  };
  payments: { id: string; amount: number; method: string; note: string | null; createdAt: string; order: { invoiceNo: string } | null; collectedBy: { name: string; role: string } | null; recordedBy: { name: string; role: string } | null }[];
  orders: { id: string; invoiceNo: string; orderDate: string; status: string; paymentStatus: string; totalAmount: number; paid: number; reviewRating: number | null; reviewComment: string | null }[];
};

const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const mName = (k: string) => new Date(k + "-01T00:00:00").toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

export default function CustomerDetail({ id, onClose, onChanged }: { id: string | null; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [tier, setTier] = useState<TierInfo | null>(null);
  const [offers, setOffers] = useState<ShopOffer[]>([]);
  const [giving, setGiving] = useState(false);

  const loadExtra = async () => {
    if (!id) return;
    const [t, o] = await Promise.all([
      fetch(`/api/admin/customers/${id}/tier`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/admin/offers?userId=${id}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
    ]);
    setTier(t);
    setOffers((o as ShopOffer[]).filter((x) => x.status === "ACTIVE" || x.status === "UPCOMING"));
  };

  const load = async (m = month) => {
    if (!id) return;
    const r = await fetch(`/api/admin/customers/${id}${m ? `?month=${m}` : ""}`, { cache: "no-store" });
    if (r.ok) setD(await r.json());
    else toast.error("Could not load the customer");
  };
  useEffect(() => {
    setD(null);
    setMonth(null);
    setTier(null);
    setOffers([]);
    setGiving(false);
    if (id) {
      void load(null);
      void loadExtra();
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (id && month) void load(month);
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!id) return null;

  const remove = async (p: Detail["payments"][number]) => {
    if (!confirm(`Delete this payment of ${tk(p.amount)}?\nThe shop's due goes up by that amount.`)) return;
    const r = await fetch(`/api/admin/payments/${p.id}`, { method: "DELETE" });
    if (!r.ok) return toast.error("Could not delete");
    void load();
    onChanged();
  };

  const s = d?.stats;
  const max = Math.max(1, ...(s?.months.map((m) => m.total) ?? [1]));
  const days = s ? [...s.days].filter((x) => x.orders > 0).reverse() : [];
  const dayMax = Math.max(1, ...days.map((x) => x.total));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="h-full w-full max-w-4xl overflow-y-auto bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-white px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{d ? d.user.shopName || d.user.name : "…"}</h2>
            {d && (
              <p className="text-sm text-gray-500">
                {d.user.name} · {d.user.phone} · {d.user.address}
              </p>
            )}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X />
          </button>
        </div>

        {!d || !s ? (
          <div className="m-6 h-64 animate-pulse rounded-xl bg-white" />
        ) : (
          <div className="space-y-5 p-4 sm:p-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label={d.account.due >= 0 ? "Due" : "Paid in advance"} value={tk(Math.abs(d.account.due))} tone={d.account.due > 0 ? "text-amber-700" : "text-green-700"} />
              <Stat label="Delivered (all time)" value={tk(s.lifetime)} />
              <Stat label="Points" value={String(s.points)} />
              <Stat label={`Rank ${mName(s.month.month)}`} value={s.month.rank ? `#${s.month.rank} of ${s.month.shops}` : "—"} />
            </div>

            <section className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="mb-1 font-semibold text-gray-800">Tier</h3>
                  {tier ? (
                    <div className="space-y-1 text-sm text-gray-600">
                      <div className="flex flex-wrap items-center gap-2">
                        <TierBadge tier={tier.tier} />
                        <span>
                          {mName(tier.lastMonth.month)}: {tier.lastMonth.tier.toLowerCase()} · this month so far: <b className="text-gray-800">{tier.thisMonth.tier.toLowerCase()}</b>
                        </span>
                      </div>
                      <div>
                        This month {tk(tier.thisMonth.total)} of {tk(tier.thisMonth.target)} · ordered {tier.thisMonth.fullDays} of {tier.thisMonth.requiredDays} delivery day(s)
                      </div>
                      {tier.next && (
                        <div className="text-xs text-gray-500">
                          To reach {tier.next.tier.toLowerCase()}: {tier.next.needs.join("; ")}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="h-10 w-64 animate-pulse rounded bg-gray-100" />
                  )}
                </div>
                <button onClick={() => setGiving(!giving)} className="rounded-lg border border-[#0F9D8F] px-3 py-1.5 text-sm font-medium text-[#0F9D8F] hover:bg-[#0F9D8F]/10">
                  {giving ? "Close" : "Give an offer"}
                </button>
              </div>
              {offers.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm">
                  {offers.map((o) => (
                    <li key={o.id} className="rounded-lg bg-green-50 px-3 py-1.5 text-green-800">
                      <b>{o.percent}%</b> {o.kind === "ORDER" ? `order discount${o.oneTime ? " (one order)" : ""}` : `extra on ${o.products.map((p) => p.name).join(", ")}`} ·{" "}
                      {o.status === "UPCOMING" ? "starts" : "until"}{" "}
                      {new Date(o.status === "UPCOMING" ? o.startsAt : new Date(o.endsAt).getTime() - 1).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" })}
                    </li>
                  ))}
                </ul>
              )}
              {giving && d && (
                <div className="mt-4 border-t pt-4">
                  <OfferForm shop={{ id: d.user.id, name: d.user.name, shopName: d.user.shopName, phone: d.user.phone }} onDone={() => (setGiving(false), void loadExtra())} />
                </div>
              )}
            </section>

            <CustomerMarketerCard userId={d.user.id} />

            <ShopLocationCard userId={d.user.id} address={d.user.address} />

            <section className="rounded-xl bg-white p-4 shadow-sm">
              <h3 className="mb-3 font-semibold text-gray-800">Receive money</h3>
              <ReceivePayment
                userId={d.user.id}
                due={Math.max(0, d.account.due)}
                allowAdvance
                onDone={() => {
                  void load();
                  onChanged();
                }}
              />
              <p className="mt-2 text-xs text-gray-500">Money clears the oldest delivered orders first.</p>
            </section>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <section className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="mb-2 font-semibold text-gray-800">Month by month</h3>
                <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
                  {[...s.months].reverse().map((m) => (
                    <li key={m.month}>
                      <button onClick={() => setMonth(m.month)} className={`w-full rounded-lg px-2 py-1 text-left hover:bg-gray-50 ${m.month === s.month.month ? "bg-[#0F9D8F]/10" : ""}`}>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-700">{mName(m.month)}</span>
                          <span className="font-medium text-gray-900">
                            {tk(m.total)} <span className="text-xs font-normal text-gray-400">· {m.orders}</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-gray-100">
                          <div className="h-1.5 rounded-full bg-[#0F9D8F]" style={{ width: `${(m.total / max) * 100}%` }} />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="mb-2 font-semibold text-gray-800">Day by day · {mName(s.month.month)}</h3>
                {days.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-500">No delivered orders this month.</p>
                ) : (
                  <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
                    {days.map((x) => (
                      <li key={x.date} className="px-2 py-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-700">{new Date(x.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span>
                          <span className="font-medium text-gray-900">{tk(x.total)}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-gray-100">
                          <div className="h-1.5 rounded-full bg-[#156A98]/70" style={{ width: `${(x.total / dayMax) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <section className="rounded-xl bg-white p-4 shadow-sm">
              <h3 className="mb-2 font-semibold text-gray-800">Statement (every invoice and payment, balance after each)</h3>
              <MoneyStatement url={`/api/admin/dues/${d.user.id}/ledger`} reload={`${d.account.due}:${d.payments.length}`} />
            </section>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <section className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="mb-2 font-semibold text-gray-800">Payments</h3>
                {d.payments.length === 0 && <p className="py-4 text-sm text-gray-500">No payments yet.</p>}
                <ul className="max-h-96 divide-y overflow-y-auto text-sm">
                  {d.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900">{tk(p.amount)}</div>
                        <div className="truncate text-xs text-gray-500">
                          {new Date(p.createdAt).toLocaleDateString("en-GB")} · {p.method === "OPENING"
                            ? "before tracking"
                            : p.method === "BANK"
                              ? "bank"
                              : !p.recordedBy
                                ? `cash at door · ${p.collectedBy?.name ?? "delivery man"}`
                                : p.collectedBy?.role === "DELIVERY_BOY"
                                  ? `cash brought by ${p.collectedBy.name}`
                                  : "cash at office"}
                          {p.recordedBy ? ` · written by ${p.recordedBy.name}` : ""}
                          {p.order ? ` · #${p.order.invoiceNo}` : ""}
                          {p.note && !p.note.startsWith("Brought by") ? ` · ${p.note}` : p.note?.includes(" · ") ? ` · ${p.note.split(" · ").slice(1).join(" · ")}` : ""}
                        </div>
                      </div>
                      <button onClick={() => remove(p)} className="shrink-0 rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete payment">
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="mb-2 font-semibold text-gray-800">Orders</h3>
                <ul className="max-h-96 divide-y overflow-y-auto text-sm">
                  {d.orders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <div className="font-medium text-gray-900">#{o.invoiceNo}</div>
                        <div className="text-xs text-gray-500">
                          {new Date(o.orderDate).toLocaleDateString("en-GB")} · {o.status.toLowerCase()}
                          {o.reviewRating != null && (
                            <span className="ml-1 text-amber-500" title={o.reviewComment || undefined}>
                              · {"★".repeat(o.reviewRating)}
                              <span className="text-gray-300">{"★".repeat(5 - o.reviewRating)}</span>
                            </span>
                          )}
                        </div>
                        {o.reviewComment && <div className="mt-0.5 max-w-[16rem] text-xs italic text-gray-500 line-clamp-2">“{o.reviewComment}”</div>}
                      </div>
                      <div className="text-right">
                        <div className="font-medium text-gray-900">{tk(o.totalAmount)}</div>
                        {o.status === "DELIVERED" && (
                          <div className={`text-xs ${o.paymentStatus === "PAID" ? "text-green-700" : o.paymentStatus === "PARTIAL_PAID" ? "text-amber-700" : "text-red-600"}`}>
                            {o.paymentStatus === "PAID" ? "paid" : o.paymentStatus === "PARTIAL_PAID" ? `paid ${tk(o.paid)} · due ${tk(Math.round((o.totalAmount - o.paid) * 100) / 100)}` : "due"}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone = "text-gray-900" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`mt-1 text-xl font-bold ${tone}`}>{value}</div>
    </div>
  );
}
