"use client";
// All-time visits: which products and which pages were opened on the customer site.
// Without userId it covers every shop; with userId only that shop.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { shopPageName } from "@/lib/shop-pages";

type Row = { views: number; shops: number; lastAt: string };
type Visits = {
  since: string | null;
  totals: { productViews: number; pageViews: number };
  products: (Row & { slug: string; name: string | null; image: string | null })[];
  pages: (Row & { page: string })[];
};

const STEP = 50;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" });
const moment = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

export default function VisitHistory({ userId }: { userId?: string }) {
  const [data, setData] = useState<Visits | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<"products" | "pages">("products");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(STEP);

  useEffect(() => {
    let active = true;
    setData(null);
    setFailed(false);
    fetch(`/api/admin/reports/visits${userId ? `?userId=${encodeURIComponent(userId)}` : ""}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => active && setData(d))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  if (failed)
    return (
      <p className="py-8 text-center text-sm text-gray-600">
        Could not load the visits.{" "}
        <button onClick={() => setAttempt((n) => n + 1)} className="font-medium text-[#156A98] hover:underline">
          Try again
        </button>
      </p>
    );
  if (!data) return <p className="py-8 text-center text-sm text-gray-500">Loading visits…</p>;

  const all =
    tab === "products"
      ? data.products.map((p) => ({ ...p, key: p.slug, title: p.name ?? p.slug, detail: p.name ? null : "No longer in the catalogue" }))
      : data.pages.map((p) => ({ ...p, key: p.page, title: shopPageName(p.page), detail: shopPageName(p.page) === p.page ? null : p.page, image: null }));
  const needle = q.trim().toLowerCase();
  const rows = needle ? all.filter((r) => `${r.title} ${r.key}`.toLowerCase().includes(needle)) : all;

  const choose = (t: "products" | "pages") => {
    setTab(t);
    setQ("");
    setLimit(STEP);
  };
  const tabClass = (on: boolean) => `rounded-md px-3 py-1.5 text-sm font-medium ${on ? "bg-white text-[#156A98] shadow-sm" : "text-gray-600 hover:text-gray-900"}`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg bg-gray-100 p-1">
          <button onClick={() => choose("products")} aria-pressed={tab === "products"} className={tabClass(tab === "products")}>
            Products ({data.products.length})
          </button>
          <button onClick={() => choose("pages")} aria-pressed={tab === "pages"} className={tabClass(tab === "pages")}>
            Pages ({data.pages.length})
          </button>
        </div>
        <label className="relative min-w-[180px] flex-1">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(STEP);
            }}
            placeholder={tab === "products" ? "Search product" : "Search page"}
            aria-label={tab === "products" ? "Search product" : "Search page"}
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-black"
          />
        </label>
      </div>
      {data.since && (
        <p className="mb-3 text-sm text-gray-500">
          {(tab === "products" ? data.totals.productViews : data.totals.pageViews).toLocaleString("en-IN")} {tab === "products" ? "product" : "page"} views since {day(data.since)}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">{needle ? "Nothing matches your search." : `No ${tab === "products" ? "product" : "page"} visits recorded yet.`}</p>
      ) : (
        <div className="overflow-x-auto">
          <ResponsiveTable className="min-w-full divide-y divide-gray-200 text-sm">
            <thead>
              <tr className="text-xs font-medium uppercase text-gray-500">
                <th className="py-2 pr-3 text-left">{tab === "products" ? "Product" : "Page"}</th>
                <th className="px-3 py-2 text-right">Views</th>
                {!userId && <th className="px-3 py-2 text-right">Shops</th>}
                <th className="py-2 pl-3 text-right">Last visit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.slice(0, limit).map((r) => (
                <tr key={r.key}>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {r.image && <img src={r.image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded bg-gray-50 object-contain" />}
                      <div className="min-w-0">
                        <div className="break-words font-medium text-gray-900">{r.title}</div>
                        {r.detail && <div className="break-all text-xs text-gray-500">{r.detail}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-gray-900">{r.views.toLocaleString("en-IN")}</td>
                  {!userId && <td className="px-3 py-2 text-right tabular-nums text-gray-700">{r.shops}</td>}
                  <td className="py-2 pl-3 text-right text-gray-600 sm:whitespace-nowrap">{moment(r.lastAt)}</td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
          {rows.length > limit && (
            <button onClick={() => setLimit((n) => n + STEP)} className="mt-3 w-full rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Show more ({rows.length - limit} left)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
