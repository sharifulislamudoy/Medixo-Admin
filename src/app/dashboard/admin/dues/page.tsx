"use client";
// Admin > Dues: who owes how much, and today's deliveries that were not fully paid.
// The office receives every due here: Full paid (one click) or Part paid (the rest stays due),
// by bank / bKash, cash at the office, or cash a delivery man brought.
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CalendarClock, ChevronRight, Phone, Search, Wallet, X } from "lucide-react";
import ReceivePayment, { tk } from "@/components/admin/ReceivePayment";
import CustomerDetail from "@/components/admin/CustomerDetail";

type Shop = { id: string; shopName: string | null; name: string; phone: string; route: string | null; rider: string | null; due: number; unpaidOrders: number; oldestDue: string | null };
type TodayRow = { orderId: string; invoiceNo: string; userId: string; shop: string; phone: string; route: string | null; rider: string | null; total: number; atDoor: number; paid: number; due: number; deliveredAt: string; shopDue: number };
type Data = {
  summary: { totalDue: number; shops: number; shown: number; shownShops: number; todayDue: number; todayOrders: number; advance: number };
  customers: Shop[];
  today: TodayRow[];
  riders: { id: string; name: string; route: string | null }[];
  routes: string[];
};
type ShopDues = {
  user: { id: string; name: string; shopName: string | null; phone: string };
  account: { due: number };
  orders: { id: string; invoiceNo: string; orderDate: string; deliveredAt: string | null; total: number; paid: number; due: number }[];
  payments: { id: string; amount: number; method: string; note: string | null; createdAt: string; recordedById: string | null; order: { invoiceNo: string } | null }[];
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const daysAgo = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 864e5));
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function DuesPage() {
  const [tab, setTab] = useState<"shops" | "today">("shops");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [route, setRoute] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  // what the "Receive" panel is open for
  const [target, setTarget] = useState<{ userId: string; orderId?: string } | null>(null);
  const [shop, setShop] = useState<ShopDues | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    const p = new URLSearchParams();
    if (search) p.set("q", search);
    if (route) p.set("code", route);
    try {
      const r = await fetch(`/api/admin/dues?${p}`, { cache: "no-store" });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "Could not load dues");
      setData(await r.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load dues");
    }
  }, [search, route]);

  const loadShop = useCallback(async (userId: string) => {
    const r = await fetch(`/api/admin/dues/${userId}`, { cache: "no-store" });
    if (r.ok) setShop(await r.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setShop(null);
    if (target) loadShop(target.userId);
  }, [target, loadShop]);

  const s = data?.summary;
  const targetOrder = target?.orderId ? shop?.orders.find((o) => o.id === target.orderId) : null;
  const riderOfShop = shop && data ? (() => {
    const c = data.customers.find((x) => x.id === shop.user.id);
    const t = data.today.find((x) => x.userId === shop.user.id);
    const name = c?.rider ?? t?.rider;
    return data.riders.find((r) => r.name === name)?.id ?? null;
  })() : null;

  const afterPayment = async () => {
    await load();
    if (!target) return;
    const r = await fetch(`/api/admin/dues/${target.userId}`, { cache: "no-store" });
    if (!r.ok) return;
    const next: ShopDues = await r.json();
    if (next.account.due <= 0) {
      setTarget(null);
      return;
    }
    // the order is now paid: keep the panel open for the rest of the shop's due
    if (target.orderId && !next.orders.some((o) => o.id === target.orderId)) setTarget({ userId: target.userId });
    setShop(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-800">Dues</h1>
        <p className="text-sm text-gray-500">
          Delivery men take money only for the order they deliver. Every other due is received here: by bank, cash at the office, or cash a delivery man brings.
        </p>
      </div>

      {s && (
        <div className="grid gap-4 md:grid-cols-3">
          <button onClick={() => setTab("shops")} className={`rounded-xl bg-white p-5 text-left shadow ring-2 ${tab === "shops" ? "ring-[#0F9D8F]" : "ring-transparent"}`}>
            <p className="flex items-center gap-1.5 text-sm text-gray-500"><Wallet size={16} /> Total due</p>
            <p className="mt-1 text-3xl font-bold text-amber-700">{tk(s.totalDue)}</p>
            <p className="mt-1 text-sm text-gray-500">{s.shops} shop(s) owe money</p>
          </button>
          <button onClick={() => setTab("today")} className={`rounded-xl bg-white p-5 text-left shadow ring-2 ${tab === "today" ? "ring-[#0F9D8F]" : "ring-transparent"}`}>
            <p className="flex items-center gap-1.5 text-sm text-gray-500"><CalendarClock size={16} /> Left due from today's deliveries</p>
            <p className="mt-1 text-3xl font-bold text-gray-800">{tk(s.todayDue)}</p>
            <p className="mt-1 text-sm text-gray-500">{s.todayOrders} order(s) not fully paid</p>
          </button>
          <div className="rounded-xl bg-white p-5 shadow">
            <p className="text-sm text-gray-500">Paid in advance</p>
            <p className="mt-1 text-3xl font-bold text-green-700">{tk(s.advance)}</p>
            <p className="mt-1 text-sm text-gray-500">Used on their next orders</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg bg-gray-100 p-1">
          {(["shops", "today"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-md px-4 py-1.5 text-sm font-medium ${tab === t ? "bg-white text-[#0F9D8F] shadow" : "text-gray-600"}`}>
              {t === "shops" ? "All shops with due" : "Today's deliveries"}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
          className="relative w-full max-w-xs"
        >
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => setSearch(q.trim())}
            placeholder="Shop, name, phone or invoice"
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-[#0F9D8F]"
          />
        </form>
        <select value={route} onChange={(e) => setRoute(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800">
          <option value="">All routes</option>
          {data?.routes.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {tab === "shops" ? (
        <div className="overflow-x-auto rounded-xl bg-white shadow">
          <table className="w-full min-w-[820px]">
            <thead className="border-b bg-gray-50">
              <tr className="text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Shop</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Unpaid orders</th>
                <th className="px-4 py-3">Due since</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {!data ? (
                <tr><td colSpan={6} className="py-12 text-center text-gray-500">Loading…</td></tr>
              ) : data.customers.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-gray-500">{search || route ? "No shop matches." : "No shop owes money. 🎉"}</td></tr>
              ) : (
                data.customers.map((c) => {
                  const old = c.oldestDue ? daysAgo(c.oldestDue) : 0;
                  return (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm">
                        <button onClick={() => setDetailId(c.id)} className="text-left">
                          <div className="font-medium text-[#156A98] hover:underline">{c.shopName || c.name}</div>
                          <div className="text-xs text-gray-500">{c.name} · {c.phone}</div>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {c.route ?? "—"}
                        {c.rider && <div className="text-xs text-gray-400">{c.rider}</div>}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{c.unpaidOrders}</td>
                      <td className="px-4 py-3 text-sm">
                        {c.oldestDue ? (
                          <span className={old >= 14 ? "font-medium text-rose-600" : old >= 7 ? "text-amber-700" : "text-gray-600"}>
                            {day(c.oldestDue)} · {old === 0 ? "today" : `${old} day(s)`}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-base font-bold text-amber-700">{tk(c.due)}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setTarget({ userId: c.id })} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-1.5 text-sm font-medium text-white">
                          Receive
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {data && data.customers.length > 0 && (search || route) && (
              <tfoot>
                <tr className="border-t bg-gray-50 text-sm">
                  <td colSpan={4} className="px-4 py-2 text-gray-600">{s?.shownShops} shop(s) shown</td>
                  <td className="px-4 py-2 text-right font-bold text-amber-700">{tk(s?.shown ?? 0)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white shadow">
          <table className="w-full min-w-[900px]">
            <thead className="border-b bg-gray-50">
              <tr className="text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Shop</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3 text-right">Order</th>
                <th className="px-4 py-3 text-right">Taken at door</th>
                <th className="px-4 py-3 text-right">Left due</th>
                <th className="px-4 py-3 text-right">Shop owes in all</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {!data ? (
                <tr><td colSpan={8} className="py-12 text-center text-gray-500">Loading…</td></tr>
              ) : data.today.length === 0 ? (
                <tr><td colSpan={8} className="py-12 text-center text-gray-500">Every delivery today was paid in full. 🎉</td></tr>
              ) : (
                data.today.map((o) => (
                  <tr key={o.orderId} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">
                      <div className="font-medium text-[#0F9D8F]">#{o.invoiceNo}</div>
                      <div className="text-xs text-gray-400">{time(o.deliveredAt)}</div>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <button onClick={() => setDetailId(o.userId)} className="text-left">
                        <div className="font-medium text-[#156A98] hover:underline">{o.shop}</div>
                        <div className="text-xs text-gray-500">{o.phone}</div>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {o.route ?? "—"}
                      {o.rider && <div className="text-xs text-gray-400">{o.rider}</div>}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700">{tk(o.total)}</td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700">{o.atDoor > 0 ? tk(o.atDoor) : "—"}</td>
                    <td className="px-4 py-3 text-right text-base font-bold text-amber-700">{tk(o.due)}</td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">{tk(o.shopDue)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setTarget({ userId: o.userId, orderId: o.orderId })} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-1.5 text-sm font-medium text-white">
                        Receive
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Receive panel */}
      {target && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={() => setTarget(null)}>
          <div className="h-full w-full max-w-md overflow-y-auto bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-gray-800">{shop ? shop.user.shopName || shop.user.name : "…"}</h2>
                {shop && (
                  <a href={`tel:${shop.user.phone}`} className="flex items-center gap-1 text-sm text-gray-500 hover:text-[#156A98]">
                    <Phone size={13} /> {shop.user.phone}
                  </a>
                )}
              </div>
              <button onClick={() => setTarget(null)} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            {!shop ? (
              <div className="m-5 h-40 animate-pulse rounded-xl bg-white" />
            ) : (
              <div className="space-y-4 p-5">
                <section className="rounded-xl bg-white p-4 shadow-sm">
                  {target.orderId && targetOrder ? (
                    <ReceivePayment
                      userId={shop.user.id}
                      due={targetOrder.due}
                      order={{ id: targetOrder.id, invoiceNo: targetOrder.invoiceNo }}
                      defaultRiderId={riderOfShop}
                      onDone={afterPayment}
                    />
                  ) : (
                    <ReceivePayment userId={shop.user.id} due={Math.max(0, shop.account.due)} defaultRiderId={riderOfShop} onDone={afterPayment} />
                  )}
                  {target.orderId && (
                    <button onClick={() => setTarget({ userId: target.userId })} className="mt-3 w-full text-center text-sm text-[#156A98] hover:underline">
                      Receive for the whole shop instead ({tk(Math.max(0, shop.account.due))})
                    </button>
                  )}
                </section>

                <section className="rounded-xl bg-white p-4 shadow-sm">
                  <h3 className="mb-2 font-semibold text-gray-800">Unpaid orders ({shop.orders.length})</h3>
                  {shop.orders.length === 0 ? (
                    <p className="text-sm text-gray-500">Nothing unpaid.</p>
                  ) : (
                    <ul className="divide-y text-sm">
                      {shop.orders.map((o) => (
                        <li key={o.id}>
                          <button
                            onClick={() => setTarget({ userId: shop.user.id, orderId: o.id })}
                            className={`flex w-full items-center justify-between gap-2 py-2 text-left hover:bg-gray-50 ${target.orderId === o.id ? "bg-[#0F9D8F]/10" : ""}`}
                          >
                            <span>
                              <span className="font-medium text-gray-800">#{o.invoiceNo}</span>
                              <span className="block text-xs text-gray-500">
                                {day(o.deliveredAt ?? o.orderDate)} · {tk(o.total)}
                                {o.paid > 0 ? ` · paid ${tk(o.paid)}` : ""}
                              </span>
                            </span>
                            <span className="flex items-center gap-1 font-semibold text-amber-700">
                              {tk(o.due)} <ChevronRight size={14} className="text-gray-400" />
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 flex items-start gap-1 text-xs text-gray-500">
                    <AlertCircle size={13} className="mt-0.5 shrink-0" /> Tap an order to receive money for that order only. Money for the whole shop clears the oldest order first.
                  </p>
                </section>

                {shop.payments.length > 0 && (
                  <section className="rounded-xl bg-white p-4 shadow-sm">
                    <h3 className="mb-2 font-semibold text-gray-800">Last payments</h3>
                    <ul className="divide-y text-sm">
                      {shop.payments.map((p) => (
                        <li key={p.id} className="flex justify-between gap-2 py-1.5">
                          <span className="text-gray-600">
                            {day(p.createdAt)} · {p.method === "BANK" ? "bank" : p.method === "OPENING" ? "before tracking" : p.recordedById ? (p.note?.startsWith("Brought by") ? p.note.split(" · ")[0].toLowerCase() : "cash at office") : "cash at door"}
                            {p.order ? ` · #${p.order.invoiceNo}` : ""}
                          </span>
                          <span className="font-medium text-gray-900">{tk(p.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <CustomerDetail id={detailId} onClose={() => setDetailId(null)} onChanged={() => void load()} />
    </div>
  );
}
