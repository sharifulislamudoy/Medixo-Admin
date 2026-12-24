"use client";
// Dashboard: today's money at a glance + the last 14 days as bar charts + where orders and dues come from.
// The full A-to-Z version is Reports > Profit & loss.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Banknote, PackageCheck, ShoppingCart, TrendingDown, TrendingUp, Truck, Wallet } from "lucide-react";
import { BarChart, DonutChart, SERIES, tk } from "./charts";
import { type Pnl, dayLabel, routeLabel } from "./pnl-types";

const DAYS = 14;

export default function DashboardPnl() {
  const [data, setData] = useState<Pnl | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/admin/reports/pnl?days=${DAYS}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || d.error || "Could not load the numbers");
        setData(d);
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <div className="mb-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  if (!data) return <div className="mb-8 h-64 animate-pulse rounded-xl bg-gray-100" />;

  const t = data.daily[data.daily.length - 1];
  const labels = data.daily.map((d) => dayLabel(d.date));
  const s = data.summary;
  const profitUp = t.profit >= 0;

  return (
    <section className="mb-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Today</h2>
          <p className="text-xs text-gray-500">{dayLabel(t.date)} · sale = delivered today, profit = sale − buying cost</p>
        </div>
        <Link href="/dashboard/admin/reports/profit-loss" className="inline-flex items-center gap-1 text-sm font-medium text-[#0F9D8F] hover:underline">
          Full profit &amp; loss report <ArrowRight size={15} />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile icon={<ShoppingCart size={18} />} title="Orders placed (payable)" value={tk(t.ordersPayable)} sub={`${t.ordersCount} orders · ${tk(t.ordersValue)} before discount`} />
        <Tile icon={<Truck size={18} />} title="Delivered (net sale)" value={tk(t.netSale)} sub={`${t.deliveredOrders} orders · discount ${tk(t.discount)}`} />
        <Tile
          icon={profitUp ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
          title={profitUp ? "Profit" : "Loss"}
          value={tk(Math.abs(t.profit))}
          tone={profitUp ? "good" : "bad"}
          sub={t.lossFromProducts ? `incl. ${tk(t.lossFromProducts)} lost on items sold under cost` : `cost ${tk(t.cost)}`}
        />
        <Tile icon={<PackageCheck size={18} />} title="Purchased" value={tk(t.purchased)} sub="received from suppliers" />
        <Tile icon={<Banknote size={18} />} title="Collected" value={tk(t.collected)} sub="cash + bank" />
        <Tile icon={<Wallet size={18} />} title="Due now (all shops)" value={tk(s.dueNow)} sub={`${s.dueShops} shop${s.dueShops === 1 ? "" : "s"} owe`} tone={s.dueNow > 0 ? "warn" : undefined} />
      </div>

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
    </section>
  );
}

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
