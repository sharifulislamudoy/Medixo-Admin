"use client";
// Admin > Customers: who orders how much and when, who is slowing down or has gone quiet,
// who owes money. Click a shop for month / day totals, payments and orders.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import CustomerDetail from "@/components/admin/CustomerDetail";
import { ACTIVITY } from "@/lib/activity";
import { TIER, TIER_ORDER, TierBadge } from "@/lib/tiers";

type Row = {
  id: string;
  name: string;
  shopName: string | null;
  phone: string;
  address: string;
  rangeTotal: number;
  rangeOrders: number;
  thisMonth: number;
  lastMonth: number;
  change: number | null;
  usualMonth: number;
  lastOrderAt: string | null;
  daysSinceLastOrder: number | null;
  orders: number;
  lifetime: number;
  points: number;
  due: number;
  advance: number;
  status: string;
  tier: string;
  tierSoFar: string;
  tierChange: "UP" | "DOWN" | "SAME";
  tierRank: number;
};
type Data = { from: string; to: string; counts: Record<string, number>; tierCounts: Record<string, number>; tierDown: number; tierRules: { target: number }; totals: { due: number; withDue: number; range: number }; inactiveAfterDays: number; customers: Row[] };

const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dhakaToday = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);

export default function CustomersPage() {
  const [from, setFrom] = useState(() => dhakaToday().slice(0, 8) + "01");
  const [to, setTo] = useState(dhakaToday);
  const [status, setStatus] = useState("");
  const [tier, setTier] = useState("");
  const [tierDown, setTierDown] = useState(false);
  const [dueOnly, setDueOnly] = useState(false);
  const [q, setQ] = useState("");
  const [qDeb, setQDeb] = useState("");
  const [sort, setSort] = useState("rangeTotal");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("status")) setStatus(p.get("status")!);
    if (p.get("due") === "1") setDueOnly(true);
    if (p.get("tier")) setTier(p.get("tier")!);
    if (p.get("tierDown") === "1") setTierDown(true);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setQDeb(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ from, to, sort, dir });
    if (status) p.set("status", status);
    if (dueOnly) p.set("due", "1");
    if (tier) p.set("tier", tier);
    if (tierDown) p.set("tierDown", "1");
    if (qDeb.trim()) p.set("q", qDeb.trim());
    const r = await fetch(`/api/admin/customers/insights?${p}`, { cache: "no-store" });
    if (r.ok) setData(await r.json());
  }, [from, to, sort, dir, status, dueOnly, tier, tierDown, qDeb]);
  useEffect(() => void load(), [load]);

  const th = (key: string, label: string, right = true) => (
    <th className={`px-3 py-2 ${right ? "text-right" : "text-left"}`}>
      <button
        onClick={() => {
          if (sort === key) setDir(dir === "asc" ? "desc" : "asc");
          else {
            setSort(key);
            setDir(key === "daysSinceLastOrder" ? "desc" : "desc");
          }
        }}
        className={`inline-flex items-center gap-1 uppercase ${sort === key ? "text-[#0b7268]" : ""}`}
      >
        {label}
        {sort === key && (dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );
  const total = data ? Object.values(data.counts).reduce((s, n) => s + n, 0) : 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Customers</h1>
        <p className="text-sm text-gray-500">Amounts are delivered orders (after returns). Activity and tier are worked out automatically every time you open this page. Tier = last finished month (rules in Settings).</p>
      </div>

      {data && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Card label={`Ordered ${data.from} → ${data.to}`} value={tk(data.totals.range)} />
          <Card label="Money due (all shops)" value={tk(data.totals.due)} sub={`${data.totals.withDue} shop(s)`} tone="amber" onClick={() => setDueOnly(true)} />
          <Card label="Inactive" value={String(data.counts.INACTIVE ?? 0)} sub={`no order for ${data.inactiveAfterDays}+ days`} tone="red" onClick={() => setStatus("INACTIVE")} />
          <Card label="Slowing down" value={String(data.counts.SLOWING ?? 0)} sub="half of usual or less" tone="amber" onClick={() => setStatus("SLOWING")} />
          <Card label="Tier dropped" value={String(data.tierDown)} sub="last month lower than the month before" tone="red" onClick={() => setTierDown(true)} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-sm">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 text-gray-400" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Shop, name, phone, address" className="w-60 rounded-lg border border-gray-300 py-2 pl-8 pr-3 text-sm text-black" />
        </div>
        <label className="flex items-center gap-1 text-sm text-gray-600">
          From <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5 text-black" />
        </label>
        <label className="flex items-center gap-1 text-sm text-gray-600">
          To <input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5 text-black" />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} /> Owes money
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip on={!status} onClick={() => setStatus("")} tone="bg-gray-100 text-gray-800">
          All ({total})
        </Chip>
        {Object.entries(ACTIVITY).map(([k, a]) => (
          <Chip key={k} on={status === k} onClick={() => setStatus(k)} tone={a.tone} title={a.hint}>
            {a.label} ({data?.counts[k] ?? 0})
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase text-gray-500">Tier</span>
        <Chip on={!tier && !tierDown} onClick={() => (setTier(""), setTierDown(false))} tone="bg-gray-100 text-gray-800">
          All
        </Chip>
        {TIER_ORDER.map((k) => (
          <Chip key={k} on={tier === k} onClick={() => setTier(tier === k ? "" : k)} tone={TIER[k].tone} title={TIER[k].hint}>
            {TIER[k].icon} {TIER[k].label} ({data?.tierCounts?.[k] ?? 0})
          </Chip>
        ))}
        <Chip on={tierDown} onClick={() => setTierDown(!tierDown)} tone="bg-red-100 text-red-800" title="last month's tier is lower than the month before">
          ↓ Tier dropped ({data?.tierDown ?? 0})
        </Chip>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <ResponsiveTable className="w-full min-w-[1100px] text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-xs text-gray-600">
              {th("shopName", "Shop", false)}
              {th("rangeTotal", "In range")}
              {th("thisMonth", "This month")}
              {th("lastMonth", "Last month")}
              {th("change", "Change")}
              {th("daysSinceLastOrder", "Last order")}
              {th("due", "Due")}
              {th("points", "Points")}
              {th("tierRank", "Tier", false)}
              <th className="px-3 py-2 text-left uppercase">Activity</th>
            </tr>
          </thead>
          <tbody className="divide-y text-gray-700">
            {!data && (
              <tr>
                <td colSpan={10} className="px-3 py-10 text-center text-gray-400">Loading…</td>
              </tr>
            )}
            {data?.customers.map((c) => (
              <tr key={c.id} onClick={() => setOpen(c.id)} className="cursor-pointer hover:bg-gray-50">
                <td className="px-3 py-2.5">
                  <div className="font-medium text-gray-900">{c.shopName || c.name}</div>
                  <div className="text-xs text-gray-500">
                    {c.shopName ? `${c.name} · ` : ""}
                    {c.phone}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="font-medium text-gray-900">{tk(c.rangeTotal)}</div>
                  <div className="text-xs text-gray-500">{c.rangeOrders} order(s)</div>
                </td>
                <td className="px-3 py-2.5 text-right">{tk(c.thisMonth)}</td>
                <td className="px-3 py-2.5 text-right">{tk(c.lastMonth)}</td>
                <td className={`px-3 py-2.5 text-right font-medium ${c.change == null ? "text-gray-400" : c.change < 0 ? "text-red-600" : "text-green-700"}`}>
                  {c.change == null ? "—" : `${c.change > 0 ? "+" : ""}${c.change}%`}
                </td>
                <td className="px-3 py-2.5 text-right">
                  {c.daysSinceLastOrder == null ? "—" : c.daysSinceLastOrder === 0 ? "today" : `${c.daysSinceLastOrder} day(s) ago`}
                </td>
                <td className={`px-3 py-2.5 text-right font-medium ${c.due > 0 ? "text-amber-700" : "text-gray-400"}`}>
                  {c.due > 0 ? tk(c.due) : c.advance > 0 ? <span className="text-green-700">+{tk(c.advance)}</span> : "—"}
                </td>
                <td className="px-3 py-2.5 text-right">{c.points}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-1">
                    <TierBadge tier={c.tier} />
                    {c.tierChange === "DOWN" && <span className="text-xs font-bold text-red-600" title="dropped since the month before">↓</span>}
                    {c.tierChange === "UP" && <span className="text-xs font-bold text-green-600" title="up since the month before">↑</span>}
                  </div>
                  {c.tierSoFar !== c.tier && <div className="mt-0.5 text-[11px] text-gray-500">this month: {TIER[c.tierSoFar as keyof typeof TIER]?.label}</div>}
                </td>
                <td className="px-3 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ACTIVITY[c.status]?.tone}`}>{ACTIVITY[c.status]?.label}</span>
                </td>
              </tr>
            ))}
            {data && data.customers.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-10 text-center text-gray-500">No customers match.</td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <CustomerDetail id={open} onClose={() => setOpen(null)} onChanged={() => void load()} />
    </div>
  );
}

function Card({ label, value, sub, tone, onClick }: { label: string; value: string; sub?: string; tone?: "red" | "amber"; onClick?: () => void }) {
  const t = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-gray-900";
  return (
    <button onClick={onClick} disabled={!onClick} className="rounded-xl bg-white p-4 text-left shadow-sm disabled:cursor-default">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`mt-1 text-lg font-bold sm:text-2xl ${t}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500">{sub}</div>}
    </button>
  );
}

function Chip({ on, onClick, tone, title, children }: { on: boolean; onClick: () => void; tone: string; title?: string; children: React.ReactNode }) {
  return (
    <button title={title} onClick={onClick} className={`rounded-full px-3 py-1 text-sm ${tone} ${on ? "ring-2 ring-[#0F9D8F]" : ""}`}>
      {children}
    </button>
  );
}
