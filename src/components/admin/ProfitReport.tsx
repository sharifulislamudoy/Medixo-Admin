"use client";
// Reports > Profit by… (date, category, delivery code, product, company) and Reports > Customer report.
// One table per view from GET /api/admin/reports/pnl. Profit is gross: net sale − buying cost of the boxes
// the shops kept. No salary or other cost is taken out. Every view adds up to the same total profit.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Download, Search } from "lucide-react";
import { BarChart, tk } from "./charts";
import PeriodPicker, { type Period, monthLabel, periodOf, periodLabel, shiftDay, weekStart } from "./PeriodPicker";
import { type Pnl, dayLabel, dhakaToday, routeLabel } from "./pnl-types";

export type ProfitView = "customer" | "date" | "category" | "code" | "product" | "company";
type Row = {
  key: string; name: string; sub?: string;
  orders?: number; ordered?: number; qty?: number;
  net: number; cost: number; profit: number; returns: number; due?: number; estimated?: boolean;
};
type Unit = "day" | "week" | "month";

const NAME: Record<ProfitView, string> = { customer: "Customer", date: "Date", category: "Category", code: "Delivery code", product: "Product", company: "Company" };
const TABS: ProfitView[] = ["date", "category", "code", "product", "company"];
const SORTS = { profit: "Most profit", loss: "Loss first", net: "Most sale", ordered: "Most ordered", name: "Name A–Z" } as const;
type Sort = keyof typeof SORTS;

const paisa = (n: number) => Math.round(n * 100);
const add = (rows: Row[], f: (r: Row) => number) => rows.reduce((s, r) => s + paisa(f(r)), 0) / 100;
const pct = (profit: number, net: number) => (net ? `${(Math.round((profit / net) * 1000) / 10).toFixed(1)}%` : "—");
/** "EYE_DROPS" → "Eye drops" */
const words = (s: string) => (s === "OTC" ? "OTC" : s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " "));

function dateRows(d: Pnl, unit: Unit): Row[] {
  const m = new Map<string, Row>();
  for (const x of d.daily) {
    const key = unit === "day" ? x.date : unit === "week" ? weekStart(x.date) : x.date.slice(0, 7);
    const name = unit === "day" ? `${dayLabel(x.date)} ${x.date.slice(0, 4)}` : unit === "week" ? `${dayLabel(key)} – ${dayLabel(shiftDay(key, 6))}` : monthLabel(x.date);
    const r = m.get(key) ?? { key, name, orders: 0, ordered: 0, net: 0, cost: 0, profit: 0, returns: 0 };
    const plus = (a: number, b: number) => (paisa(a) + paisa(b)) / 100;
    m.set(key, {
      ...r, orders: r.orders! + x.ordersCount, ordered: plus(r.ordered!, x.ordersPayable), net: plus(r.net, x.netSale),
      cost: plus(r.cost, x.cost), profit: plus(r.profit, x.profit), returns: plus(r.returns, x.returns),
    });
  }
  return [...m.values()];
}

function rowsOf(d: Pnl, view: ProfitView, unit: Unit): Row[] {
  switch (view) {
    case "date":
      return dateRows(d, unit);
    case "customer":
      return d.customers.map((c) => ({
        key: c.userId, name: c.shopName || c.name || "(deleted)", sub: [c.shopName ? c.name : "", c.phone].filter(Boolean).join(" · "),
        orders: c.orders, ordered: c.ordersPayable, net: c.netSale, cost: c.cost, profit: c.profit, returns: c.returns, due: c.dueNow, estimated: c.costEstimated,
      }));
    case "code":
      return d.areas
        .filter((a) => a.orders || a.delivered)
        .map((a) => ({ key: a.routeId ?? "none", name: a.routeId ? routeLabel(a) : "No delivery code", orders: a.orders, ordered: a.ordersPayable, net: a.netSale, cost: (paisa(a.netSale) - paisa(a.profit)) / 100, profit: a.profit, returns: a.returns }));
    case "product":
      return d.products
        .filter((p) => p.soldQty || p.returnedQty || p.faultQty)
        .map((p) => ({ key: p.productId, name: p.name, sub: [p.generic, p.brand].filter(Boolean).join(" · "), qty: p.soldQty, net: p.netSale, cost: p.cost, profit: p.profit, returns: (paisa(p.returned) + paisa(p.fault)) / 100, estimated: p.costEstimated }));
    default:
      return (view === "category" ? d.categories : d.companies).map((g) => ({
        key: g.name ?? "none", name: g.name ? (view === "category" ? words(g.name) : g.name) : `No ${NAME[view].toLowerCase()}`, sub: `${g.products} product${g.products === 1 ? "" : "s"}`,
        qty: g.qty, net: g.netSale, cost: g.cost, profit: g.profit, returns: g.returns, estimated: g.costEstimated,
      }));
  }
}

const inp = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F]";

export default function ProfitReport({ customers = false }: { customers?: boolean }) {
  const [view, setView] = useState<ProfitView>(customers ? "customer" : "date");
  const [period, setPeriod] = useState<Period>(() => periodOf("month", dhakaToday()));
  const [unit, setUnit] = useState<Unit>("day");
  const [data, setData] = useState<Pnl | null>(null);
  const [failed, setFailed] = useState("");
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("profit");
  const [limit, setLimit] = useState(50);

  useEffect(() => {
    let gone = false;
    setLoading(true);
    setFailed("");
    fetch(`/api/admin/reports/pnl?from=${period.from}&to=${period.to}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || d.error || "Could not load the report");
        if (!gone) setData(d);
      })
      .catch((e) => {
        if (gone) return;
        // never leave another period's numbers under the new date
        setData(null);
        setFailed((e as Error).message);
        toast.error((e as Error).message);
      })
      .finally(() => !gone && setLoading(false));
    return () => {
      gone = true;
    };
  }, [period.from, period.to]);

  const pickPeriod = (p: Period) => {
    if (p.mode !== period.mode) setUnit(p.mode === "year" ? "month" : "day");
    setPeriod(p);
    setLimit(50);
  };

  const all = useMemo(() => (data ? rowsOf(data, view, unit) : []), [data, view, unit]);
  const hasOrders = view === "customer" || view === "date" || view === "code";
  const rows = useMemo(() => {
    if (view === "date") return [...all].sort((a, b) => b.key.localeCompare(a.key));
    const s = q.trim().toLowerCase();
    const by: Record<Sort, (a: Row, b: Row) => number> = {
      profit: (a, b) => b.profit - a.profit,
      loss: (a, b) => a.profit - b.profit,
      net: (a, b) => b.net - a.net,
      ordered: (a, b) => (b.ordered ?? b.qty ?? 0) - (a.ordered ?? a.qty ?? 0),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return all.filter((r) => !s || `${r.name} ${r.sub ?? ""}`.toLowerCase().includes(s)).sort(by[sort]);
  }, [all, q, sort, view]);

  const s = data?.summary;
  // products, categories and companies do not carry the invoice rounding to whole taka: it has its own line
  const rounding = s && (view === "product" || view === "category" || view === "company") ? s.rounding : 0;
  const filtered = view !== "date" && q.trim() !== "";

  const csv = () => {
    const head = [NAME[view], "Details", ...(hasOrders ? ["Orders", "Order amount"] : ["Boxes sold"]), "Net sale", "Buying cost", "Profit", "Margin %", "Returns", ...(view === "customer" ? ["Due now"] : [])];
    const lines = rows.map((r) => [r.name, r.sub ?? "", ...(hasOrders ? [r.orders, r.ordered] : [r.qty]), r.net, r.cost, r.profit, r.net ? Math.round((r.profit / r.net) * 1000) / 10 : "", r.returns, ...(view === "customer" ? [r.due] : [])]);
    // a leading = + - @ in a name would run as a formula in Excel
    const esc = (v: unknown) => {
      const t = typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : String(v ?? "");
      return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...lines].map((l) => l.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `profit-by-${view}-${period.from}-to-${period.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const chart = view === "date" ? [...all] : [];
  const th = "px-4 py-3 text-right font-semibold";
  const td = "px-4 py-2.5 text-right";

  return (
    <div className="space-y-5 text-gray-800">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">{customers ? "Customer report" : "Profit reports"}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {customers ? "Who orders how much, and how much profit their delivered orders made." : "Gross profit: selling price after discount − buying cost. Salaries and other costs are not taken out."}
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        {!customers && (
          <div className="flex flex-wrap gap-1 border-b border-gray-200" role="tablist">
            {TABS.map((v) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => { setView(v); setQ(""); setLimit(50); if (sort === "ordered") setSort("profit"); }}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${view === v ? "border-[#156A98] text-[#156A98]" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
                By {NAME[v].toLowerCase()}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PeriodPicker value={period} onChange={pickPeriod} />
          {view === "date" && period.mode !== "day" && (
            <label className="text-sm text-gray-500">
              One row per{" "}
              <select className={inp} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                <option value="day">day</option>
                <option value="week">week</option>
                <option value="month">month</option>
              </select>
            </label>
          )}
        </div>
      </div>

      {failed ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{failed}</div>
      ) : !data || !s ? (
        <div className="h-96 animate-pulse rounded-xl bg-gray-100" />
      ) : (
        <div className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile title="Orders placed" value={tk(s.ordersPayable)} sub={`${s.ordersCount} order${s.ordersCount === 1 ? "" : "s"} · ${s.shopsOrdered} shop${s.shopsOrdered === 1 ? "" : "s"}`} />
            <Tile title="Delivered (net sale)" value={tk(s.netSale)} sub={`${s.deliveredOrders} order${s.deliveredOrders === 1 ? "" : "s"}`} />
            <Tile title="Buying cost" value={tk(s.cost)} sub="of the boxes shops kept" />
            <Tile title={s.profit >= 0 ? "Profit" : "Loss"} value={tk(Math.abs(s.profit))} sub={`${pct(s.profit, s.netSale)} of net sale`} tone={s.profit >= 0 ? "good" : "bad"} />
          </div>

          {view === "date" && chart.length > 1 && (
            <div className="max-w-3xl rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold">Profit per {unit}</h3>
              <BarChart labels={chart.map((r) => (unit === "month" ? r.name.slice(0, 3) : dayLabel(r.key)))} series={[{ name: "Profit", values: chart.map((r) => r.profit), color: "#008a17", signed: true }]} />
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3">
              {view !== "date" ? (
                <>
                  <div className="relative min-w-[200px] flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input className={`${inp} w-full pl-9`} placeholder={view === "customer" ? "Search shop, name or phone" : `Search ${NAME[view].toLowerCase()}`} value={q} onChange={(e) => { setQ(e.target.value); setLimit(50); }} />
                  </div>
                  <select className={inp} aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    {(Object.keys(SORTS) as Sort[]).map((k) => <option key={k} value={k}>{k === "ordered" && !hasOrders ? "Most boxes sold" : SORTS[k]}</option>)}
                  </select>
                </>
              ) : (
                <span className="flex-1 text-sm font-semibold">{periodLabel(period)}</span>
              )}
              <button onClick={csv} disabled={!rows.length} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40">
                <Download size={15} /> CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <ResponsiveTable className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="bg-[#156A98] text-left text-white">
                    <th className="px-4 py-3 font-semibold">{NAME[view]}</th>
                    {hasOrders ? <><th className={th}>Orders</th><th className={th}>Order amount</th></> : <th className={th}>Boxes sold</th>}
                    <th className={th}>Net sale</th>
                    <th className={th}>Buying cost</th>
                    <th className={th}>Profit</th>
                    <th className={th}>Margin</th>
                    <th className={th}>Returns</th>
                    {view === "customer" && <th className={th}>Due now</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, view === "date" ? undefined : limit).map((r, i) => (
                    <tr key={r.key} className={`border-t border-gray-100 tabular-nums ${i % 2 ? "bg-gray-50/60" : ""}`}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-gray-900">{r.name}</div>
                        {r.sub && <div className="text-xs text-gray-500">{r.sub}</div>}
                      </td>
                      {hasOrders ? <><td className={td}>{r.orders}</td><td className={td}>{tk(r.ordered ?? 0)}</td></> : <td className={td}>{(r.qty ?? 0).toLocaleString("en-IN")}</td>}
                      <td className={td}>{tk(r.net)}</td>
                      <td className={td}>{tk(r.cost)}{r.estimated && <span className="text-amber-600" title="Some products have no buying record: their saved cost price is used"> *</span>}</td>
                      <td className={`${td} font-semibold ${r.profit < 0 ? "text-red-600" : "text-green-700"}`}>{tk(r.profit)}</td>
                      <td className={`${td} text-gray-600`}>{pct(r.profit, r.net)}</td>
                      <td className={`${td} text-gray-600`}>{r.returns ? tk(r.returns) : "—"}</td>
                      {view === "customer" && <td className={`${td} ${(r.due ?? 0) > 0 ? "text-amber-700" : "text-gray-600"}`}>{!r.due ? "—" : r.due < 0 ? `${tk(-r.due)} advance` : tk(r.due)}</td>}
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={9} className="py-10 text-center text-gray-400">Nothing in this period</td></tr>}
                </tbody>
                {rows.length > 0 && (
                  <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold tabular-nums">
                    {rounding !== 0 && !filtered && (
                      <tr className="font-normal text-gray-600">
                        <td className="px-4 py-1.5">Invoice rounding to whole taka</td>
                        <td />
                        <td className="px-4 py-1.5 text-right">{tk(rounding)}</td>
                        <td />
                        <td className="px-4 py-1.5 text-right">{tk(rounding)}</td>
                        <td colSpan={2} />
                      </tr>
                    )}
                    <tr>
                      <td className="px-4 py-2.5">{filtered ? `Total of ${rows.length} found` : "Total"}</td>
                      {hasOrders ? <><td className={td}>{rows.reduce((a, r) => a + (r.orders ?? 0), 0)}</td><td className={td}>{tk(add(rows, (r) => r.ordered ?? 0))}</td></> : <td className={td}>{rows.reduce((a, r) => a + (r.qty ?? 0), 0).toLocaleString("en-IN")}</td>}
                      {(() => {
                        const round = filtered ? 0 : paisa(rounding);
                        const net = (paisa(add(rows, (r) => r.net)) + round) / 100;
                        const profit = (paisa(add(rows, (r) => r.profit)) + round) / 100;
                        return (
                          <>
                            <td className={td}>{tk(net)}</td>
                            <td className={td}>{tk(add(rows, (r) => r.cost))}</td>
                            <td className={`${td} ${profit < 0 ? "text-red-600" : "text-green-700"}`}>{tk(profit)}</td>
                            <td className={td}>{pct(profit, net)}</td>
                          </>
                        );
                      })()}
                      <td className={td}>{tk(add(rows, (r) => r.returns))}</td>
                      {view === "customer" && <td className={td}>{tk(add(rows, (r) => Math.max(0, r.due ?? 0)))}</td>}
                    </tr>
                  </tfoot>
                )}
              </ResponsiveTable>
            </div>
            {view !== "date" && rows.length > limit && (
              <button onClick={() => setLimit((l) => l + 100)} className="w-full border-t border-gray-100 py-2.5 text-sm font-medium text-[#156A98] hover:bg-gray-50">
                Show more ({rows.length - limit} left)
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-gray-500">
            Orders count on the day they were placed (cancelled ones left out). Sale, cost, profit and returns count on the day the order was delivered.
            {" "}<span className="text-amber-600">*</span> = some products have no buying record, their saved cost price is used.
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
