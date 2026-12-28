"use client";
// Admin > Product demand: which products shops order, how much, how often, and whether it is growing.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Flame, Search, TrendingDown, TrendingUp, X } from "lucide-react";

type Freq = "DAILY" | "FREQUENT" | "WEEKLY" | "OCCASIONAL";
type Row = {
  productId: string;
  name: string;
  category: string;
  brand: string | null;
  generic: string | null;
  price: number;
  selling: boolean;
  units: number;
  orders: number;
  shops: number;
  days: number;
  value: number;
  frequency: Freq;
  prevUnits: number;
  trend: number | null;
  perDay: number[];
};
type Data = { from: string; to: string; openDays: number; days: string[]; rows: Row[]; stopped: { productId: string; name: string; prevUnits: number; prevShops: number }[] };
type One = { product: { name: string }; openDays: number; perDay: { day: string; units: number }[]; shops: { userId: string; shop: string; phone: string; units: number; orders: number; last: string }[] };

const FREQ: Record<Freq, { label: string; tone: string; hint: string }> = {
  DAILY: { label: "Daily", tone: "bg-emerald-100 text-emerald-800", hint: "ordered on 80%+ of open days" },
  FREQUENT: { label: "Frequent", tone: "bg-sky-100 text-sky-800", hint: "ordered on 40%+ of open days" },
  WEEKLY: { label: "Weekly", tone: "bg-amber-100 text-amber-800", hint: "about once a week" },
  OCCASIONAL: { label: "Occasional", tone: "bg-gray-100 text-gray-600", hint: "now and then" },
};
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const dhaka = (plus = 0) => new Date(Date.now() + 6 * 3600e3 + plus * 864e5).toISOString().slice(0, 10);

/** last day of a month ("2026-12" or any day in it), or today while the month is still running */
const monthLast = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return last < dhaka() ? last : dhaka();
};

function Spark({ values, h = 28 }: { values: number[]; h?: number }) {
  const max = Math.max(1, ...values);
  const w = Math.max(60, values.length * 4);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${values.length} ${h}`} preserveAspectRatio="none" className="block">
      {values.map((v, i) => (
        <rect key={i} x={i + 0.15} width={0.7} y={h - (v / max) * h} height={(v / max) * h} className={v ? "fill-[#0F9D8F]" : "fill-gray-200"} />
      ))}
    </svg>
  );
}

export default function DemandPage() {
  const [from, setFrom] = useState(dhaka(-29));
  const [to, setTo] = useState(dhaka());
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [freq, setFreq] = useState<Freq | "">("");
  const [company, setCompany] = useState("");
  const [sort, setSort] = useState<keyof Row>("units");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [open, setOpen] = useState<string | null>(null);
  const [one, setOne] = useState<One | null>(null);

  const load = useCallback(async () => {
    setError("");
    const r = await fetch(`/api/admin/demand?from=${from}&to=${to}`, { cache: "no-store" });
    const d = await r.json().catch(() => null);
    if (!r.ok) return setError(d?.message || "Could not load");
    setData(d);
  }, [from, to]);
  useEffect(() => void load(), [load]);

  useEffect(() => {
    setOne(null);
    if (!open) return;
    fetch(`/api/admin/demand/${open}?from=${from}&to=${to}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setOne);
  }, [open, from, to]);

  const companies = useMemo(() => [...new Set((data?.rows ?? []).map((r) => r.brand).filter((b): b is string => !!b))].sort(), [data]);
  const rows = useMemo(() => {
    let r = data?.rows ?? [];
    const text = q.trim().toLowerCase();
    if (text) r = r.filter((x) => [x.name, x.generic, x.brand].some((v) => v?.toLowerCase().includes(text)));
    if (freq) r = r.filter((x) => x.frequency === freq);
    if (company) r = r.filter((x) => x.brand === company);
    const sign = dir === "asc" ? 1 : -1;
    return [...r].sort((a, b) => {
      const x = a[sort] as number | string | null, y = b[sort] as number | string | null;
      if (x == null) return 1;
      if (y == null) return -1;
      return x < y ? -sign : x > y ? sign : 0;
    });
  }, [data, q, freq, company, sort, dir]);

  const counts = useMemo(() => (data?.rows ?? []).reduce<Record<string, number>>((c, r) => ((c[r.frequency] = (c[r.frequency] ?? 0) + 1), c), {}), [data]);
  const rising = useMemo(() => [...(data?.rows ?? [])].filter((r) => r.trend !== null && r.trend >= 30 && r.units >= 5).sort((a, b) => (b.trend ?? 0) - (a.trend ?? 0)).slice(0, 5), [data]);
  const falling = useMemo(() => [...(data?.rows ?? [])].filter((r) => r.trend !== null && r.trend <= -30 && r.prevUnits >= 5).sort((a, b) => (a.trend ?? 0) - (b.trend ?? 0)).slice(0, 5), [data]);
  const topValue = useMemo(() => [...(data?.rows ?? [])].sort((a, b) => b.value - a.value).slice(0, 5), [data]);

  const th = (key: keyof Row, label: string, right = true) => (
    <th className={`px-3 py-2 ${right ? "text-right" : "text-left"}`}>
      <button
        onClick={() => (sort === key ? setDir(dir === "asc" ? "desc" : "asc") : (setSort(key), setDir("desc")))}
        className={`inline-flex items-center gap-1 uppercase ${sort === key ? "text-[#0b7268]" : ""}`}
      >
        {label}
        {sort === key && (dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );

  const Top = ({ title, icon, list, show }: { title: string; icon: React.ReactNode; list: Row[]; show: (r: Row) => string }) => (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-700">
        {icon} {title}
      </h3>
      {list.length === 0 ? (
        <p className="text-sm text-gray-400">Nothing yet.</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {list.map((r) => (
            <li key={r.productId} className="flex justify-between gap-2">
              <button onClick={() => setOpen(r.productId)} className="truncate text-left text-gray-800 hover:text-[#156A98]">
                {r.name}
              </button>
              <span className="shrink-0 font-medium text-gray-900">{show(r)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Product demand</h1>
        <p className="text-sm text-gray-500">
          What shops order (ordered − their own returns), how many shops, on how many days, and against the same number of days before. Open days = days any shop ordered.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-sm">
        {[
          { l: "7 days", f: dhaka(-6) },
          { l: "30 days", f: dhaka(-29) },
          { l: "90 days", f: dhaka(-89) },
        ].map((p) => (
          <button key={p.l} onClick={() => (setFrom(p.f), setTo(dhaka()))} className={`rounded-full border px-3 py-1.5 text-sm ${from === p.f && to === dhaka() ? "border-[#0F9D8F] bg-[#0F9D8F] text-white" : "border-gray-300 text-gray-700"}`}>
            {p.l}
          </button>
        ))}
        <label className="flex items-center gap-1.5 text-sm text-gray-500">
          Month
          <input
            type="month"
            value={from.endsWith("-01") && to === monthLast(from) ? from.slice(0, 7) : ""}
            max={dhaka().slice(0, 7)}
            onChange={(e) => {
              if (!/^\d{4}-\d{2}$/.test(e.target.value)) return;
              setFrom(`${e.target.value}-01`);
              setTo(monthLast(e.target.value));
            }}
            className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-black"
          />
        </label>
        <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-black" />
        <span className="text-gray-500">to</span>
        <input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-black" />
        {data && <span className="ml-auto text-sm text-gray-500">{data.openDays} open day(s) · {data.rows.length} products ordered</span>}
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {data && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Top title="Most value" icon={<Flame size={16} className="text-orange-500" />} list={topValue} show={(r) => tk(r.value)} />
          <Top title="Growing fastest" icon={<TrendingUp size={16} className="text-green-600" />} list={rising} show={(r) => `+${r.trend}%`} />
          <Top title="Falling" icon={<TrendingDown size={16} className="text-red-600" />} list={falling} show={(r) => `${r.trend}%`} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 text-gray-400" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product, generic, company" className="w-60 rounded-lg border border-gray-300 py-2 pl-8 pr-3 text-sm text-black" />
        </div>
        <select value={company} onChange={(e) => setCompany(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-black">
          <option value="">All companies</option>
          {companies.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button onClick={() => setFreq("")} className={`rounded-full px-3 py-1.5 text-sm ${!freq ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-700"}`}>
          All
        </button>
        {(Object.keys(FREQ) as Freq[]).map((f) => (
          <button key={f} onClick={() => setFreq(freq === f ? "" : f)} title={FREQ[f].hint} className={`rounded-full px-3 py-1.5 text-sm ${FREQ[f].tone} ${freq === f ? "ring-2 ring-offset-1 ring-gray-500" : ""}`}>
            {FREQ[f].label} ({counts[f] ?? 0})
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <ResponsiveTable className="w-full min-w-[1050px] text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-xs text-gray-600">
              {th("name", "Product", false)}
              {th("units", "Boxes")}
              {th("shops", "Shops")}
              {th("orders", "Orders")}
              {th("days", "Days")}
              <th className="px-3 py-2 text-left uppercase">How often</th>
              {th("value", "Value")}
              {th("trend", "Trend")}
              <th className="px-3 py-2 text-left uppercase">Day by day</th>
            </tr>
          </thead>
          <tbody className="divide-y text-gray-700">
            {!data && (
              <tr>
                <td colSpan={9} className="px-3 py-10 text-center text-gray-400">Loading…</td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.productId} onClick={() => setOpen(r.productId)} className="cursor-pointer hover:bg-gray-50">
                <td className="px-3 py-2">
                  <div className="font-medium text-gray-900">
                    {r.name}
                    {!r.selling && <span className="ml-1.5 rounded bg-red-50 px-1.5 text-[11px] text-red-600">not selling</span>}
                  </div>
                  <div className="text-xs text-gray-500">{[r.brand, r.generic].filter(Boolean).join(" · ")}</div>
                </td>
                <td className="px-3 py-2 text-right font-semibold text-gray-900">{r.units.toLocaleString("en-IN")}</td>
                <td className="px-3 py-2 text-right">{r.shops}</td>
                <td className="px-3 py-2 text-right">{r.orders}</td>
                <td className="px-3 py-2 text-right">
                  {r.days}
                  <span className="text-gray-400">/{data?.openDays}</span>
                </td>
                <td className="px-3 py-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${FREQ[r.frequency].tone}`}>{FREQ[r.frequency].label}</span>
                </td>
                <td className="px-3 py-2 text-right">{tk(r.value)}</td>
                <td className={`px-3 py-2 text-right font-medium ${r.trend == null ? "text-sky-700" : r.trend < 0 ? "text-red-600" : r.trend > 0 ? "text-green-700" : "text-gray-500"}`}>
                  {r.trend == null ? "new" : `${r.trend > 0 ? "+" : ""}${r.trend}%`}
                </td>
                <td className="px-3 py-2">
                  <Spark values={r.perDay.slice(-45)} />
                </td>
              </tr>
            ))}
            {data && rows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-10 text-center text-gray-500">No product matches.</td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      {data && data.stopped.length > 0 && (
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <h3 className="mb-2 text-sm font-semibold text-gray-700">Ordered before, not at all in this period</h3>
          <div className="flex flex-wrap gap-2 text-sm">
            {data.stopped.map((s) => (
              <span key={s.productId} className="rounded-full bg-red-50 px-3 py-1 text-red-700">
                {s.name} · was {s.prevUnits} box(es), {s.prevShops} shop(s)
              </span>
            ))}
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={() => setOpen(null)}>
          <div className="h-full w-full max-w-lg overflow-y-auto bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex items-center justify-between border-b bg-white px-5 py-4">
              <h2 className="truncate text-lg font-bold text-gray-800">{one?.product.name ?? "…"}</h2>
              <button onClick={() => setOpen(null)} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            {!one ? (
              <div className="m-5 h-40 animate-pulse rounded-xl bg-white" />
            ) : (
              <div className="space-y-4 p-5">
                <div className="rounded-xl bg-white p-4 shadow-sm">
                  <p className="mb-2 text-sm text-gray-600">Boxes per day · {from} to {to}</p>
                  <Spark values={one.perDay.map((d) => d.units)} h={60} />
                </div>
                <div className="rounded-xl bg-white p-4 shadow-sm">
                  <h3 className="mb-2 font-semibold text-gray-800">Shops that order it ({one.shops.length})</h3>
                  <ul className="divide-y text-sm">
                    {one.shops.map((s) => (
                      <li key={s.userId} className="flex justify-between gap-2 py-2">
                        <span>
                          <span className="font-medium text-gray-900">{s.shop}</span>
                          <span className="block text-xs text-gray-500">
                            {s.phone} · {s.orders} order(s) · last {new Date(s.last).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                          </span>
                        </span>
                        <span className="font-semibold text-gray-900">{s.units} box(es)</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
