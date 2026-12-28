"use client";
// Admin > Customer Reviews: what shops said after delivery (1–5 stars + comment).
// Summary on top, filter by stars, search by shop / phone / invoice.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, Search, Star } from "lucide-react";
import CustomerDetail from "@/components/admin/CustomerDetail";

type Review = {
  id: string;
  invoiceNo: string;
  reviewRating: number;
  reviewComment: string | null;
  reviewedAt: string | null;
  deliveryDate: string;
  totalAmount: number;
  user: { id: string; name: string; phone: string; shopName: string | null };
};
type Data = {
  summary: { total: number; average: number; counts: number[]; delivered30: number; rated30: number };
  reviews: Review[];
};

const tk = (n: number) => `৳${n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={size} className={s <= n ? "text-yellow-400 fill-yellow-400" : "text-gray-300"} />
      ))}
    </span>
  );
}

export default function AdminReviewsPage() {
  const [stars, setStars] = useState(0);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    const p = new URLSearchParams();
    if (stars) p.set("stars", String(stars));
    if (search) p.set("q", search);
    try {
      const r = await fetch(`/api/admin/reviews?${p}`, { cache: "no-store" });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "Could not load reviews");
      setData(await r.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load reviews");
    }
  }, [stars, search]);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.summary;
  const maxCount = s ? Math.max(1, ...s.counts) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Customer Reviews</h1>
        <p className="text-sm text-gray-500">After every delivery the shop gets a notification and is asked to rate it.</p>
      </div>

      {s && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow">
            <p className="text-sm text-gray-500">Average rating</p>
            <div className="mt-1 flex items-center gap-3">
              <span className="text-4xl font-bold text-gray-800">{s.total ? s.average.toFixed(1) : "—"}</span>
              <Stars n={Math.round(s.average)} size={20} />
            </div>
            <p className="mt-1 text-sm text-gray-500">{s.total} reviews in total</p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow">
            <p className="mb-2 text-sm text-gray-500">How many of each</p>
            {[5, 4, 3, 2, 1].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStars(stars === n ? 0 : n)}
                className={`flex w-full items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-gray-50 ${stars === n ? "bg-amber-50" : ""}`}
              >
                <span className="w-6 text-right text-gray-600">{n}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                  <span className={`block h-full rounded-full ${n >= 4 ? "bg-emerald-500" : n === 3 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${(s.counts[n - 1] / maxCount) * 100}%` }} />
                </span>
                <span className="w-8 text-right text-gray-700">{s.counts[n - 1]}</span>
              </button>
            ))}
          </div>
          <div className="rounded-xl bg-white p-5 shadow">
            <p className="text-sm text-gray-500">Last 30 days</p>
            <p className="mt-1 text-4xl font-bold text-gray-800">
              {s.delivered30 ? Math.round((s.rated30 / s.delivered30) * 100) : 0}%
            </p>
            <p className="mt-1 text-sm text-gray-500">
              of delivered orders were rated ({s.rated30} of {s.delivered30})
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
          className="relative w-full max-w-sm"
        >
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => setSearch(q.trim())}
            placeholder="Shop, name, phone or invoice"
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30"
          />
        </form>
        {[0, 5, 4, 3, 2, 1].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setStars(n)}
            className={`rounded-full border px-3 py-1.5 text-sm ${stars === n ? "border-[#0F9D8F] bg-[#0F9D8F] text-white" : "border-gray-300 bg-white text-gray-700 hover:border-[#0F9D8F]"}`}
          >
            {n === 0 ? "All" : `${n}★`}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <ResponsiveTable className="w-full min-w-[820px]">
          <thead className="border-b bg-gray-50">
            <tr className="text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3">Shop</th>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Rating</th>
              <th className="px-4 py-3">Comment</th>
              <th className="px-4 py-3">Delivered</th>
              <th className="px-4 py-3">Rated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {!data ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-gray-500">Loading…</td>
              </tr>
            ) : data.reviews.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-gray-500">No reviews{stars || search ? " match this filter" : " yet"}.</td>
              </tr>
            ) : (
              data.reviews.map((r) => (
                <tr key={r.id} className={`align-top hover:bg-gray-50 ${r.reviewRating <= 2 ? "bg-rose-50/40" : ""}`}>
                  <td className="px-4 py-3 text-sm">
                    <button type="button" onClick={() => setOpenId(r.user.id)} className="text-left">
                      <div className="font-medium text-[#156A98] hover:underline">{r.user.shopName || r.user.name}</div>
                      <div className="text-xs text-gray-500">
                        {r.user.name} · {r.user.phone}
                      </div>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <div className="font-medium text-[#0F9D8F]">{r.invoiceNo}</div>
                    <div className="text-xs text-gray-500">{tk(r.totalAmount)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Stars n={r.reviewRating} />
                  </td>
                  <td className="max-w-md px-4 py-3 text-sm text-gray-700">
                    {r.reviewComment ? (
                      <span className="flex gap-1.5">
                        <MessageSquareText className="mt-0.5 h-4 w-4 flex-shrink-0 text-gray-400" />
                        <span className="whitespace-pre-line break-words">{r.reviewComment}</span>
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">{date(r.deliveryDate)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">{r.reviewedAt ? date(r.reviewedAt) : "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <CustomerDetail id={openId} onClose={() => setOpenId(null)} onChanged={() => void load()} />
    </div>
  );
}
