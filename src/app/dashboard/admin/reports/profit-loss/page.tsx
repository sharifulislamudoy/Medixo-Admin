"use client";
// Admin > Reports > Profit & loss — one clean table: how many sold, buying price, selling price,
// discount per unit and profit, for each product. Pick the dates, a route, and delivered / not delivered yet.
// The numbers come from the backend's src/lib/pnl.ts (exact to the paisa): every invoice discount is shared
// over its products by value (the same % off each product), and profit = net sale − buying cost.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Download, Search } from "lucide-react";
import { tk } from "@/components/admin/charts";
import { type Pnl, type PnlProduct, dayLabel, dhakaToday } from "@/components/admin/pnl-types";

const shift = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
function preset(key: string): { from: string; to: string } {
  const today = dhakaToday();
  switch (key) {
    case "today": return { from: today, to: today };
    case "yesterday": return { from: shift(today, -1), to: shift(today, -1) };
    case "7": return { from: shift(today, -6), to: today };
    case "month": return { from: `${today.slice(0, 8)}01`, to: today };
    case "lastMonth": {
      const first = `${today.slice(0, 8)}01`;
      const last = shift(first, -1);
      return { from: `${last.slice(0, 8)}01`, to: last };
    }
    default: return { from: shift(today, -29), to: today };
  }
}
const PRESETS = [["today", "Today"], ["yesterday", "Yesterday"], ["7", "7 days"], ["30", "30 days"], ["month", "This month"], ["lastMonth", "Last month"]] as const;

/** One row of the table, in money per unit; profit is the exact total from the server. */
type Row = { id: string; name: string; sub: string; qty: number; buy: number; sell: number; discount: number; profit: number; estimated: boolean; sale: number; discountTotal: number; cost: number };

function rowsOf(products: PnlProduct[], open: boolean): Row[] {
  return products
    .map((p) => {
      const qty = open ? p.openQty : p.soldQty;
      const sale = open ? p.openSale : p.sale;
      const disc = open ? p.openDiscount : p.discount;
      const cost = open ? p.openCost : p.cost;
      return {
        id: p.productId,
        name: p.name,
        sub: [p.generic, p.brand].filter(Boolean).join(" · "),
        qty,
        buy: qty ? cost / qty : 0,
        sell: qty ? sale / qty : 0,
        discount: qty ? disc / qty : 0,
        profit: open ? p.openProfit : p.profit,
        // no buying record: the product's saved cost price is used (shown with *)
        estimated: open ? p.openCostEstimated : p.costEstimated,
        sale,
        discountTotal: disc,
        cost,
      };
    })
    .filter((r) => r.qty > 0);
}

const SORTS: Record<string, { label: string; fn: (a: Row, b: Row) => number }> = {
  profit: { label: "Profit: high to low", fn: (a, b) => b.profit - a.profit },
  loss: { label: "Loss first", fn: (a, b) => a.profit - b.profit },
  qty: { label: "Most sold", fn: (a, b) => b.qty - a.qty },
  name: { label: "Name A–Z", fn: (a, b) => a.name.localeCompare(b.name) },
};

const inp = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F]";
const money = (n: number) => tk(Math.round(n * 100) / 100);

export default function ProfitLossPage() {
  const [range, setRange] = useState(preset("30"));
  const [active, setActive] = useState("30");
  const [route, setRoute] = useState("");
  const [view, setView] = useState<"delivered" | "open">("delivered");
  const [data, setData] = useState<Pnl | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("profit");
  const [limit, setLimit] = useState(50);

  useEffect(() => {
    let gone = false;
    setLoading(true);
    fetch(`/api/admin/reports/pnl?from=${range.from}&to=${range.to}${route ? `&route=${route}` : ""}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || d.error || "Could not load the report");
        if (!gone) setData(d);
      })
      .catch((e) => toast.error((e as Error).message))
      .finally(() => !gone && setLoading(false));
    return () => {
      gone = true;
    };
  }, [range, route]);

  const open = view === "open";
  const all = useMemo(() => (data ? rowsOf(data.products, open) : []), [data, open]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter((r) => !s || r.name.toLowerCase().includes(s) || r.sub.toLowerCase().includes(s)).sort(SORTS[sort].fn);
  }, [all, q, sort]);

  const s = data?.summary;
  // totals of the whole view (not only the rows on screen)
  const tot = s
    ? open
      ? { qty: all.reduce((a, r) => a + r.qty, 0), sale: s.openSale, discount: s.openDiscount, rounding: s.openRounding, net: s.openNetSale, cost: s.openCost, profit: s.openProfit, orders: s.openOrders }
      : { qty: all.reduce((a, r) => a + r.qty, 0), sale: s.sale, discount: s.discount, rounding: s.rounding, net: s.netSale, cost: s.cost, profit: s.profit, orders: s.deliveredOrders }
    : null;
  const productsProfit = all.reduce((a, r) => a + Math.round(r.profit * 100), 0) / 100;

  const csv = () => {
    if (!data) return;
    const head = ["Product", "Generic / company", "Sold", "Purchase price", "Sell price", "Discount per unit", "Sale", "Discount", "Cost", "Profit"];
    const lines = rows.map((r) => [r.name, r.sub, r.qty, r.buy.toFixed(2), r.sell.toFixed(2), r.discount.toFixed(2), r.sale, r.discountTotal, r.cost, r.profit]);
    const esc = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const blob = new Blob(["\ufeff" + [head, ...lines].map((l) => l.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `profit-${open ? "not-delivered" : "delivered"}-${data.period.from}-to-${data.period.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5 text-gray-800">
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Profit &amp; loss</h1>

      {/* filters: one row */}
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map(([k, l]) => (
            <button key={k} onClick={() => { setActive(k); setRange(preset(k)); }}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${active === k ? "bg-[#0F9D8F] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
              {l}
            </button>
          ))}
        </div>
        <label className="text-xs text-gray-500">From<br />
          <input type="date" className={inp} value={range.from} max={range.to} onChange={(e) => { if (e.target.value) { setActive(""); setRange({ ...range, from: e.target.value }); } }} />
        </label>
        <label className="text-xs text-gray-500">To<br />
          <input type="date" className={inp} value={range.to} min={range.from} max={dhakaToday()} onChange={(e) => { if (e.target.value) { setActive(""); setRange({ ...range, to: e.target.value }); } }} />
        </label>
        <label className="text-xs text-gray-500">Route<br />
          <select className={inp} value={route} onChange={(e) => setRoute(e.target.value)}>
            <option value="">All routes</option>
            {data?.routes.map((r) => <option key={r.id} value={r.id}>{r.code}{r.areas.length ? ` · ${r.areas.slice(0, 2).join(", ")}` : ""}</option>)}
          </select>
        </label>
        <label className="text-xs text-gray-500">Show<br />
          <select className={inp} value={view} onChange={(e) => setView(e.target.value as "delivered" | "open")}>
            <option value="delivered">Delivered</option>
            <option value="open">Not delivered yet</option>
          </select>
        </label>
      </div>

      {!data || !s || !tot ? (
        <div className="h-96 animate-pulse rounded-xl bg-gray-100" />
      ) : (
        <div className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          {/* five numbers */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Tile title={open ? "Boxes ordered" : "Boxes sold"} value={tot.qty.toLocaleString("en-IN")} sub={`${tot.orders} ${open ? "open" : "delivered"} order${tot.orders === 1 ? "" : "s"}`} />
            <Tile title="Sale" value={money(tot.sale)} sub="at selling price" />
            <Tile title="Discount" value={money(tot.discount)} sub={tot.rounding ? `rounding ${money(tot.rounding)}` : "all offers"} />
            <Tile title="Buying cost" value={money(tot.cost)} sub={`net sale ${money(tot.net)}`} />
            <Tile title={tot.profit >= 0 ? (open ? "Expected profit" : "Profit") : open ? "Expected loss" : "Loss"} value={money(Math.abs(tot.profit))}
              sub={tot.net ? `${Math.round((tot.profit / tot.net) * 1000) / 10}% of net sale` : "—"} tone={tot.profit >= 0 ? "good" : "bad"} />
          </div>

          {/* the table */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3">
              <div className="relative min-w-[220px] flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input className={`${inp} w-full pl-9`} placeholder="Search product, generic or company" value={q} onChange={(e) => { setQ(e.target.value); setLimit(50); }} />
              </div>
              <select className={inp} value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <button onClick={csv} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <Download size={15} /> CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <ResponsiveTable className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="bg-[#156A98] text-left text-white">
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 text-right font-semibold">{open ? "Ordered" : "Sold"}</th>
                    <th className="px-4 py-3 text-right font-semibold">Purchase price</th>
                    <th className="px-4 py-3 text-right font-semibold">Sell price</th>
                    <th className="px-4 py-3 text-right font-semibold">Discount / unit</th>
                    <th className="px-4 py-3 text-right font-semibold">{open ? "Expected profit" : "Profit"}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, limit).map((r, i) => (
                    <tr key={r.id} className={`border-t border-gray-100 tabular-nums ${i % 2 ? "bg-gray-50/60" : ""}`}
                      title={`${r.qty} × (${money(r.sell)} − ${money(r.discount)} − ${money(r.buy)}) ≈ ${money(r.profit)}  ·  sale ${money(r.sale)}, discount ${money(r.discountTotal)}, cost ${money(r.cost)}`}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-gray-900">{r.name}</div>
                        {r.sub && <div className="text-xs text-gray-500">{r.sub}</div>}
                      </td>
                      <td className="px-4 py-2.5 text-right">{r.qty.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-2.5 text-right">
                        {r.buy === 0 ? <span className="font-medium text-amber-600" title="No buying price anywhere: set the product's cost, or profit shows too high">no cost</span> : money(r.buy)}
                        {r.estimated && r.buy !== 0 && <span className="text-amber-600" title="No buying record: the product's saved cost price is used"> *</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right">{money(r.sell)}</td>
                      <td className="px-4 py-2.5 text-right text-gray-600">{r.discount ? money(r.discount) : "—"}</td>
                      <td className={`px-4 py-2.5 text-right font-semibold ${r.profit < 0 ? "text-red-600" : "text-green-700"}`}>{money(r.profit)}</td>
                    </tr>
                  ))}
                  {!rows.length && (
                    <tr><td colSpan={6} className="py-10 text-center text-gray-400">{open ? "No open orders in these dates" : "Nothing delivered in these dates"}</td></tr>
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot className="border-t-2 border-gray-300 bg-gray-50 tabular-nums">
                    <tr>
                      <td className="px-4 py-2 font-semibold">All products</td>
                      <td className="px-4 py-2 text-right font-semibold">{tot.qty.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{money(tot.cost)}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{money(tot.sale)}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{money(tot.discount)}</td>
                      <td className="px-4 py-2 text-right font-semibold">{money(productsProfit)}</td>
                    </tr>
                    {tot.rounding !== 0 && (
                      <tr className="text-gray-600">
                        <td className="px-4 py-1.5" colSpan={5}>Invoice rounding to whole taka</td>
                        <td className="px-4 py-1.5 text-right">{money(tot.rounding)}</td>
                      </tr>
                    )}
                    <tr className="border-t border-gray-300">
                      <td className="px-4 py-2.5 font-bold" colSpan={5}>{open ? "Expected profit" : "Profit"} (net sale {money(tot.net)} − buying cost {money(tot.cost)})</td>
                      <td className={`px-4 py-2.5 text-right text-base font-bold ${tot.profit < 0 ? "text-red-600" : "text-green-700"}`}>{money(tot.profit)}</td>
                    </tr>
                  </tfoot>
                )}
              </ResponsiveTable>
            </div>
            {rows.length > limit && (
              <button onClick={() => setLimit((l) => l + 100)} className="w-full border-t border-gray-100 py-2.5 text-sm font-medium text-[#156A98] hover:bg-gray-50">
                Show more ({rows.length - limit} left)
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-gray-500">
            {dayLabel(data.period.from)}{data.period.from !== data.period.to ? ` – ${dayLabel(data.period.to)}` : ""}.
            {" "}<b>How profit is counted:</b> each product has a <b>moving average buying cost</b> that is updated every time we buy
            (stock 0 or less → the new rate; otherwise (boxes in stock × old average + boxes bought × rate) ÷ all boxes).
            When an order is <b>delivered</b>, that average is saved on each of its lines and never changes again, so a day&apos;s profit stays the same for ever.
            Profit = net sale − boxes kept × that saved cost. Each invoice&apos;s discount is shared over its products by value (the same % off each).
            Purchase price, sell price and discount are averages per unit. <span className="text-amber-600">*</span> = no buying record, the product&apos;s saved cost price is used.
            Not delivered yet = pending, processing and shipped orders placed in these dates, at today&apos;s average cost.
          </p>
        </div>
      )}
    </div>
  );
}

function Tile({ title, value, sub, tone }: { title: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  const c = tone === "good" ? "text-green-700" : tone === "bad" ? "text-red-600" : "text-gray-900";
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-gray-500">{title}</div>
      <div className={`mt-1 text-base font-bold tabular-nums sm:text-lg xl:text-xl ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-gray-500">{sub}</div>}
    </div>
  );
}
