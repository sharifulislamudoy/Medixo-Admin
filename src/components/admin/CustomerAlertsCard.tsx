"use client";
// Dashboard: shops that went quiet, shops slowing down, tier drops, money owed. Click to open the list.
import { useEffect, useState } from "react";
import Link from "next/link";
import { UserMinus, TrendingDown, Wallet, Crown } from "lucide-react";

type D = { counts: Record<string, number>; tierDown: number; totals: { due: number; withDue: number }; inactiveAfterDays: number };

export default function CustomerAlertsCard() {
  const [d, setD] = useState<D | null>(null);
  useEffect(() => {
    fetch("/api/admin/customers/insights", { cache: "no-store" }).then((r) => r.ok && r.json()).then((x) => x && setD(x)).catch(() => {});
  }, []);
  if (!d) return null;
  const items = [
    { href: "/dashboard/admin/customers?status=INACTIVE", icon: UserMinus, n: String(d.counts.INACTIVE ?? 0), label: "regular shops went quiet", sub: `no order for ${d.inactiveAfterDays}+ days`, tone: "text-red-700 bg-red-50" },
    { href: "/dashboard/admin/customers?status=SLOWING", icon: TrendingDown, n: String(d.counts.SLOWING ?? 0), label: "shops ordering less", sub: "half of their usual month or less", tone: "text-amber-700 bg-amber-50" },
    { href: "/dashboard/admin/customers?tierDown=1", icon: Crown, n: String(d.tierDown ?? 0), label: "shops dropped a tier", sub: "last month lower than the month before", tone: "text-red-700 bg-red-50" },
    { href: "/dashboard/admin/dues", icon: Wallet, n: `৳${d.totals.due.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`, label: "money due", sub: `${d.totals.withDue} shop(s)`, tone: "text-amber-800 bg-amber-50" },
  ];
  return (
    <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {items.map(({ href, icon: Icon, n, label, sub, tone }) => (
        <Link key={href} href={href} className="flex items-center gap-4 rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <span className={`rounded-xl p-3 ${tone}`}>
            <Icon size={22} />
          </span>
          <span>
            <span className="block text-2xl font-bold text-gray-900">{n}</span>
            <span className="block text-sm text-gray-700">{label}</span>
            <span className="block text-xs text-gray-500">{sub}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
