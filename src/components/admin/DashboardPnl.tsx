"use client";
// Dashboard: the money totals of a period (today by default) + the last 14 days as bar charts
// + where orders and dues come from. The full version is Reports > Profit & loss.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Banknote, HandCoins, Landmark, PackageCheck, PackageX, Percent, ShoppingCart, Tag, TrendingDown, TrendingUp, Undo2, Wallet } from "lucide-react";
import { BarChart, DonutChart, SERIES, tk } from "./charts";
import { type Pnl, dayLabel, dhakaToday, routeLabel } from "./pnl-types";
import { shiftDay } from "./PeriodPicker";

const DAYS = 14;
const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["7", "7 days"], ["month", "This month"]] as const;
type Range = (typeof RANGES)[number][0];
const datesOf = (r: Range) => {
  const today = dhakaToday();
  if (r === "today") return { from: today, to: today };
  if (r === "yesterday") return { from: shiftDay(today, -1), to: shiftDay(today, -1) };
  return { from: r === "7" ? shiftDay(today, -6) : `${today.slice(0, 7)}-01`, to: today };
};

async function load(query: string): Promise<Pnl> {
  const r = await fetch(`/api/admin/reports/pnl?${query}`, { cache: "no-store" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || d.error || "Could not load the numbers");
  return d;
}

export default function DashboardPnl() {
  return (
    <section className="mb-8 space-y-6">
      <Totals />
      <Charts />
    </section>
  );
}

function Charts() {
  const [data, setData] = useState<Pnl | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    load(`days=${DAYS}`).then(setData).catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!data) return <div className="h-64 animate-pulse rounded-xl bg-gray-100" />;

  const labels = data.daily.map((d) => dayLabel(d.date));
  const s = data.summary;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card title={`Orders vs delivered · last ${DAYS} days`}>
        <BarChart
          labels={labels}
          series={[
            { name: "Orders placed", values: data.daily.map((d) => d.ordersPayable), color: SERIES[0] },
            { name: "Delivered (net sale)", values: data.daily.map((d) => d.netSale), color: SERIES[2] },
            { name: "Purchased", values: data.daily.map((d) => d.purchased), color: SERIES[1] },
          ]}
        />
      </Card>
      <Card title={`Profit / loss per day · last ${DAYS} days`} right={<span className={s.profit >= 0 ? "text-green-700" : "text-red-600"}>{s.profit >= 0 ? "Profit" : "Loss"} {tk(Math.abs(s.profit))}{s.margin !== null ? ` · ${s.margin}%` : ""}</span>}>
        <BarChart labels={labels} series={[{ name: "Profit", values: data.daily.map((d) => d.profit), color: "#008a17", signed: true }]} />
      </Card>
      <Card title={`Where orders come from · last ${DAYS} days`} hint="Share of order value per delivery route">
        <DonutChart
          slices={data.areas.map((a) => ({ label: routeLabel(a), value: a.ordersPayable, note: `${a.orders} orders` }))}
          center="Orders"
          empty="No orders in this period"
        />
      </Card>
      <Card title="Where the due is (now)" hint="Money shops still owe, per delivery route">
        <DonutChart
          slices={data.areas.map((a) => ({ label: routeLabel(a), value: a.due, note: `${a.dueShops} shops` }))}
          center="Due"
          empty="No shop owes anything"
        />
      </Card>
    </div>
  );
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The twelve totals of the chosen period */
function Totals() {
  const [range, setRange] = useState<Range>("today");
  const [data, setData] = useState<Pnl | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let gone = false;
    const { from, to } = datesOf(range);
    setLoading(true);
    setError("");
    load(`from=${from}&to=${to}`)
      .then((d) => !gone && setData(d))
      .catch((e) => {
        if (gone) return;
        setData(null);
        setError((e as Error).message);
      })
      .finally(() => !gone && setLoading(false));
    return () => {
      gone = true;
    };
  }, [range]);

  const s = data?.summary;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {RANGES.map(([k, l]) => (
            <button key={k} onClick={() => setRange(k)} aria-pressed={range === k}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${range === k ? "bg-[#0F9D8F] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
              {l}
            </button>
          ))}
        </div>
        <Link href="/dashboard/admin/reports/profit" className="inline-flex items-center gap-1 text-sm font-medium text-[#0F9D8F] hover:underline">
          Profit reports <ArrowRight size={15} />
        </Link>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : !data || !s ? (
        <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
      ) : (
        <div className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Tile icon={<ShoppingCart size={18} />} title="Total orders" value={tk(s.ordersPayable)} sub={plural(s.ordersCount, "order") + (s.cancelledOrders ? ` · ${s.cancelledOrders} cancelled left out` : "")} />
            <Tile icon={<Undo2 size={18} />} title="Total return" value={tk(both(s.customerReturns, s.faultReturns))} sub="sent back by shops" />
            <Tile icon={<Tag size={18} />} title="Sale discount" value={tk(s.discount)} sub="all offers on delivered orders" />
            <Tile icon={<HandCoins size={18} />} title="Actual sale" value={tk(s.actualSale ?? 0)} tone="good" sub="delivered − return − due, old due paid added" />

            <Tile icon={<Banknote size={18} />} title="Total cash" value={tk(s.collectedCash)} sub="received in cash" />
            <Tile icon={<Landmark size={18} />} title="Bank" value={tk(s.collectedBank)} sub="bank / mobile banking" />
            <Tile icon={<Wallet size={18} />} title="Paid" value={tk(s.collected)} sub={`cash + bank${s.dueCollected ? ` · ${tk(s.dueCollected)} of old due` : ""}`} />
            <Tile icon={<Wallet size={18} />} title="Due" value={tk(s.dueAdded ?? 0)} tone={s.dueAdded ? "warn" : undefined} sub={`new due · all shops owe ${tk(s.dueNow)} now`} />

            <Tile icon={<PackageCheck size={18} />} title="Total purchase" value={tk(s.purchaseIn)} sub="received from suppliers" />
            <Tile icon={<PackageX size={18} />} title="Purchase return" value={tk(s.purchaseReturn)} sub="sent back to suppliers" />
            <Tile icon={s.profit >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />} title={s.profit >= 0 ? "Net margin (profit)" : "Net margin (loss)"} value={tk(s.profit)} tone={s.profit >= 0 ? "good" : "bad"} sub={`sale ${tk(s.netSale)} − cost ${tk(s.cost)}`} />
            <Tile icon={<Percent size={18} />} title="Profit margin" value={s.margin === null ? "—" : `${s.margin}%`} tone={s.margin === null ? undefined : s.margin >= 0 ? "good" : "bad"} sub="profit ÷ net sale" />
          </div>
          <p className="text-xs text-gray-500">
            Actual sale {tk(s.actualSale ?? 0)} = delivered {tk(s.netSale)} (return and discount already out) − new due {tk(s.dueAdded ?? 0)} + old due paid {tk(s.dueCollected ?? 0)}.
            {" "}Orders not delivered yet are not in it.
          </p>
        </div>
      )}
    </div>
  );
}

/** a + b taka without 0.1 + 0.2 errors */
const both = (a: number, b: number) => (Math.round(a * 100) + Math.round(b * 100)) / 100;

function Tile({ icon, title, value, sub, tone }: { icon: React.ReactNode; title: string; value: string; sub?: string; tone?: "good" | "bad" | "warn" }) {
  const c = tone === "good" ? "text-green-700" : tone === "bad" ? "text-red-600" : tone === "warn" ? "text-amber-700" : "text-gray-900";
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
        <span className="text-gray-400">{icon}</span>
        {title}
      </div>
      <div className={`mt-1 text-xl font-bold tabular-nums ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] leading-tight text-gray-500">{sub}</div>}
    </div>
  );
}

function Card({ title, hint, right, children }: { title: string; hint?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
          {hint && <p className="text-xs text-gray-500">{hint}</p>}
        </div>
        {right && <div className="text-sm font-semibold">{right}</div>}
      </div>
      {children}
    </div>
  );
}
