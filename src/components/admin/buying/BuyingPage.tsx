"use client";
// Admin > Buying: one buying list at a time, shown to suppliers on one fixed link (/supplier).
// Start buying → check the list → Open with an end time → offers come in (cheapest rate wins) → closes by itself.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertTriangle, CheckCircle, ChevronDown, ChevronRight, Clock, Copy, History, Lock, Play, Plus, Search,
  ShoppingCart, Timer, Trash2, Truck,
} from "lucide-react";
import DuplicateReview, { type ReviewGroup } from "@/components/admin/DuplicateReview";
import DeliveryRunPicker from "@/components/admin/DeliveryRunPicker";
import { dayText, slotName, type Run, type Slot } from "@/lib/delivery-slot";
import { useLive } from "@/lib/live";
import ForecastPanel from "@/components/admin/buying/ForecastPanel";

type Offer = { id: string; vendorName: string; quantity: number; allocated: number; rate: number; createdAt: string; extra?: boolean };
type Line = {
  id: string;
  productId: string;
  snapshotName: string;
  snapshotSku: string;
  unit: string;
  company: string | null;
  image: string | null;
  orderQuantity: number;
  stock: number;
  stillComing: number;
  requiredQuantity: number;
  remaining: number | null;
  covered: number;
  maxRate: number;
  lastRate: number | null;
  mrp: number | null;
  sellPrice: number | null;
  breakEvenPrice: number | null;
  expectedCost: number | null;
  bestRate: number | null;
  pendingForecasts: number;
  offers: Offer[];
};
type List = {
  id: string;
  prNumber: string;
  state: "DRAFT" | "OPEN" | "CLOSED";
  /** the delivery it buys for: slot empty = both, day empty = every order (lists from before slots) */
  deliverySlot: Slot | null;
  deliveryDay: string | null;
  createdAt: string;
  opensAt: string | null;
  expiresAt: string | null;
  items: Line[];
};
type Data = { list: List | null; pendingOrders: number; lastMinutes: number | null; stillComingBoxes: number };

const money = (n: number | null | undefined) => (n == null ? "—" : `৳${n.toFixed(2)}`);
const paisa = (n: number) => Math.round(n * 100);
// green = at or below expected cost, amber = less profit, red = loss (above break-even) or above MRP
function tone(l: Pick<Line, "maxRate" | "breakEvenPrice" | "expectedCost" | "mrp">) {
  const r = paisa(l.maxRate);
  if (l.breakEvenPrice != null && r > paisa(l.breakEvenPrice)) return "border-red-500 bg-red-50 text-red-700";
  if (l.mrp && r > paisa(l.mrp)) return "border-red-500 bg-red-50 text-red-700";
  if (l.expectedCost != null && r > paisa(l.expectedCost)) return "border-amber-400 bg-amber-50 text-amber-800";
  return "border-green-500 bg-green-50 text-green-800";
}
// datetime-local value (this computer's time) <-> Date
const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
function left(ms: number) {
  if (ms <= 0) return "closing…";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}h ${m}m left` : `${m}m ${String(sec).padStart(2, "0")}s left`;
}
async function send(path: string, body?: unknown) {
  const r = await fetch("/api/admin/buying" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: d };
}
const btn = "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50";
const primary = btn + " bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white shadow-sm hover:opacity-90";
const outline = btn + " border border-gray-300 bg-white text-gray-700 hover:bg-gray-50";

/** the delivery a list buys for (undefined = a list from before slots: every order) */
const listRun = (l: List): Run | undefined => (l.deliveryDay ? { slot: l.deliverySlot ?? "ALL", day: dhakaKey(l.deliveryDay) } : undefined);
const dhakaKey = (iso: string) => new Date(new Date(iso).getTime() + 6 * 3600 * 1000).toISOString().slice(0, 10);

export default function BuyingPage() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [review, setReview] = useState<{ cutoff: string; groups: ReviewGroup[]; then: "/start" | "/add-orders"; run?: Run } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [version, setVersion] = useState(0); // bumps on every reload (forecast tab reloads with it)

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/buying", { cache: "no-store" });
    if (r.ok) {
      setData(await r.json());
      setVersion((v) => v + 1);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  // Live updates (Cloudflare): any change to the list or a new offer → reload at once.
  // Short pause so a burst of offers reloads once.
  const soon = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useLive("/api/admin/realtime-ticket", (event) => {
    if (event !== "buying" && event !== "connected") return;
    clearTimeout(soon.current);
    soon.current = setTimeout(() => void load(), 400);
  });
  // open list: the timer ticks; offers are re-checked every 5 s (every 30 s when live updates work)
  const open = data?.list?.state === "OPEN";
  useEffect(() => {
    if (!open) return;
    const t = setInterval(load, live ? 30000 : 5000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      clearInterval(c);
    };
  }, [open, load, live]);
  // the end time passed while the page is open → reload once (the server closes it)
  useEffect(() => {
    if (open && data?.list?.expiresAt && new Date(data.list.expiresAt).getTime() <= now) void load();
  }, [open, now, data, load]);

  const run = async (path: "/start" | "/add-orders", delivery?: Run) => {
    setBusy(path);
    try {
      const r = await send(path, delivery);
      if (r.status === 409 && Array.isArray(r.data.review)) {
        setReview({ cutoff: r.data.cutoff, groups: r.data.review, then: path, run: delivery });
        return;
      }
      if (!r.ok) throw new Error(r.data.message || "Could not do that.");
      if (path === "/start") toast.success(`Buying list ready: ${r.data.items.length} products`);
      else toast.success(`${r.data.orders} new order(s) processed · ${r.data.grown} line(s) grew · ${r.data.newLines} new product(s)`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not do that.");
    } finally {
      setBusy(null);
    }
  };

  if (!data)
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#0F9D8F]" />
      </div>
    );

  return (
    <div className="space-y-5 xl:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-800">
            <ShoppingCart className="text-[#0F9D8F]" /> Buying
          </h1>
          <p className="text-sm text-gray-500">
            One list at a time · suppliers see it on one link · cheapest rate gets the order first
            <span className={`ml-2 inline-flex items-center gap-1 text-xs ${live ? "text-green-700" : "text-gray-400"}`} title={live ? "Live updates on" : "Checking every few seconds"}>
              <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-green-500" : "bg-gray-300"}`} /> {live ? "live" : "auto-refresh"}
            </span>
          </p>
        </div>
        <Link href="/dashboard/admin/buying/history" className={outline}>
          <History size={16} /> Buying history
        </Link>
      </div>

      {!data.list ? (
        <StartCard data={data} busy={busy} onStart={(delivery) => run("/start", delivery)} />
      ) : (
        <ListView list={data.list} data={data} now={now} busy={busy} setBusy={setBusy} reload={load} addOrders={() => run("/add-orders", listRun(data.list!))} version={version} />
      )}

      {review && (
        <DuplicateReview
          cutoff={review.cutoff}
          groups={review.groups}
          run={review.run}
          onClose={() => setReview(null)}
          onDone={() => {
            const { then, run: delivery } = review;
            setReview(null);
            void run(then, delivery);
          }}
        />
      )}
    </div>
  );
}

function StartCard({ data, busy, onStart }: { data: Data; busy: string | null; onStart: (delivery: Run) => void }) {
  const [delivery, setDelivery] = useState<Run | null>(null);
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
            <Lock size={12} /> Buying is closed now
          </p>
          <h2 className="text-xl font-semibold text-gray-800">Start a new buying list</h2>
          <ul className="space-y-1 text-sm text-gray-600">
            <li>
              • Choose the delivery to buy for. Its pending orders are processed first (duplicate check, merge per shop, offers); the others stay pending.
            </li>
            <li>• Every product this delivery is short of goes on the list, including what was not bought last time.</li>
            {data.stillComingBoxes > 0 && (
              <li className="text-amber-700">
                • {data.stillComingBoxes} box(es) from earlier lists have not arrived yet: they are not bought again. Receive them, or mark
                them &quot;not coming&quot; in Buying history.
              </li>
            )}
          </ul>
        </div>
        <div className="space-y-4">
          <DeliveryRunPicker status="OPEN" both value={delivery} onChange={setDelivery} disabled={!!busy} />
          <button onClick={() => delivery && onStart(delivery)} disabled={!!busy || !delivery} className={primary + " w-full justify-center px-6 py-3 text-base"}>
            <Play size={18} /> {busy === "/start" ? "Processing orders…" : delivery ? `Start buying: ${slotName(delivery.slot)}, ${dayText(delivery.day)}` : "Choose Morning or Evening"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ListView({
  list, data, now, busy, setBusy, reload, addOrders, version,
}: {
  list: List; data: Data; now: number; busy: string | null;
  setBusy: (s: string | null) => void; reload: () => Promise<void>; addOrders: () => void; version: number;
}) {
  const draft = list.state === "DRAFT";
  const [tab, setTab] = useState<"lines" | "forecasts">("lines");
  const pendingForecasts = list.items.reduce((s, l) => s + (l.pendingForecasts ?? 0), 0);
  const [search, setSearch] = useState("");
  const [hideZero, setHideZero] = useState(true);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [minutes, setMinutes] = useState(data.lastMinutes ?? 120);
  const [endsAt, setEndsAt] = useState(() => toLocalInput(new Date(Date.now() + (data.lastMinutes ?? 120) * 60000)));
  const [editEnd, setEditEnd] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.items
      .filter((l) => !hideZero || l.requiredQuantity > 0)
      .filter((l) => !onlyOpen || (l.remaining ?? 0) > 0)
      .filter((l) => !q || l.snapshotName.toLowerCase().includes(q) || l.snapshotSku.toLowerCase().includes(q) || (l.company ?? "").toLowerCase().includes(q));
  }, [list, search, hideZero, onlyOpen]);

  const buying = list.items.filter((l) => l.requiredQuantity > 0);
  const boxes = buying.reduce((s, l) => s + l.requiredQuantity, 0);
  const covered = buying.reduce((s, l) => s + l.covered, 0);
  const value = buying.reduce((s, l) => s + l.offers.reduce((a, o) => a + paisa(o.rate) * o.allocated, 0), 0) / 100;
  const suppliers = new Set(buying.flatMap((l) => l.offers.map((o) => o.vendorName))).size;
  const link = typeof window === "undefined" ? "/supplier" : window.location.origin + "/supplier";

  const act = async (key: string, path: string, body?: unknown, done?: string) => {
    setBusy(key);
    try {
      let r = await send(path, body);
      if (r.status === 409 && Array.isArray(r.data.warnings)) {
        const lines = r.data.warnings.map((w: { name: string; rate: number; problem: string }) => `• ${w.name}: ৳${w.rate.toFixed(2)} is ${w.problem}`).join("\n");
        if (!confirm(`Check these max rates:\n\n${lines}\n\nOpen anyway?`)) return;
        r = await send(path, { ...(body as object), confirmWarnings: true });
      }
      if (!r.ok) throw new Error(r.data.message || "Could not do that.");
      if (done) toast.success(done);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not do that.");
    } finally {
      setBusy(null);
    }
  };

  const setQuick = (m: number) => {
    setMinutes(m);
    setEndsAt(toLocalInput(new Date(Date.now() + m * 60000)));
  };
  const endsIso = () => new Date(endsAt).toISOString();
  const end = list.expiresAt ? new Date(list.expiresAt).getTime() : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {draft ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  <AlertTriangle size={12} /> Preparing: suppliers can&apos;t see it yet
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /> Open for suppliers
                </span>
              )}
              {!draft && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#156A98]/10 px-3 py-1 text-xs font-semibold text-[#156A98]">
                  <Timer size={12} /> {left(end - now)} · ends {new Date(end).toLocaleString()}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {list.deliveryDay && <b className="text-gray-700">{slotName(list.deliverySlot)} delivery, up to {dayText(list.deliveryDay)} · </b>}
              {list.prNumber} · started {new Date(list.createdAt).toLocaleString()}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={addOrders} disabled={!!busy} className={outline} title="Process this delivery's orders that came in after the list started and add them here">
              <Plus size={16} /> {busy === "/add-orders" ? "Adding…" : "Add new orders"}
              {data.pendingOrders > 0 && <span className="rounded-full bg-red-500 px-1.5 text-xs text-white">{data.pendingOrders}</span>}
            </button>
            {draft ? (
              <button
                onClick={() => confirm("Throw this list away? (orders stay processed)") && act("discard", "/discard", {}, "List discarded")}
                disabled={!!busy}
                className={outline + " text-red-600"}
              >
                <Trash2 size={16} /> Discard
              </button>
            ) : (
              <>
                <button onClick={() => setEditEnd((v) => !v)} className={outline}>
                  <Clock size={16} /> Change end time
                </button>
                <button
                  onClick={() => confirm("Close buying now for every supplier?") && act("close", "/close", {}, "Buying closed")}
                  disabled={!!busy}
                  className={btn + " border border-red-200 bg-white text-red-600 hover:bg-red-50"}
                >
                  <Lock size={16} /> Close now
                </button>
              </>
            )}
          </div>
        </div>

        {/* Timer: open (draft) or change end time (open) */}
        {(draft || editEnd) && (
          <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl bg-gray-50 p-4">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">{draft ? "Open until" : "New end time"}</p>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[30, 60, 120, 240, ...(data.lastMinutes && ![30, 60, 120, 240].includes(data.lastMinutes) ? [data.lastMinutes] : [])].map((m) => (
                <button
                  key={m}
                  onClick={() => setQuick(m)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${minutes === m ? "border-[#0F9D8F] bg-[#0F9D8F]/10 text-[#0F9D8F]" : "border-gray-300 bg-white text-gray-600"}`}
                >
                  {m < 60 ? `${m} min` : `${m / 60} h`}
                  {m === data.lastMinutes ? " (last time)" : ""}
                </button>
              ))}
            </div>
            {draft ? (
              <button
                onClick={() => act("open", "/open", { endsAt: endsIso() }, "Open: suppliers can offer now")}
                disabled={!!busy || !buying.length}
                className={primary + " ml-auto"}
              >
                <Play size={16} /> {busy === "open" ? "Opening…" : `Open for suppliers (${buying.length} products)`}
              </button>
            ) : (
              <button
                onClick={() => act("extend", "/extend", { endsAt: endsIso() }, "End time changed").then(() => setEditEnd(false))}
                disabled={!!busy}
                className={primary + " ml-auto"}
              >
                Save end time
              </button>
            )}
          </div>
        )}

        {/* Fixed link */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <span className="text-sm font-medium text-gray-700">Supplier link (always the same):</span>
          <div className="flex flex-1 gap-2">
            <input readOnly value={link} onFocus={(e) => e.target.select()} className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-700" />
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  toast.success("Link copied");
                } catch {
                  toast.error("Select the link and copy it");
                }
              }}
              className={primary}
            >
              <Copy size={16} /> Copy
            </button>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Products to buy", value: buying.length },
          { label: "Boxes covered", value: `${covered} / ${boxes}` },
          { label: "Suppliers offering", value: suppliers },
          { label: "Value of winning offers", value: money(value) },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="text-lg font-semibold text-gray-800">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Lines | Forecasts */}
      {!draft && (
        <div className="flex w-fit rounded-lg bg-gray-100 p-0.5 text-sm">
          <button onClick={() => setTab("lines")} className={`rounded-md px-4 py-1.5 ${tab === "lines" ? "bg-white font-medium text-[#0F9D8F] shadow-sm" : "text-gray-600"}`}>
            Products
          </button>
          <button onClick={() => setTab("forecasts")} className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 ${tab === "forecasts" ? "bg-white font-medium text-[#0F9D8F] shadow-sm" : "text-gray-600"}`}>
            Forecasts {pendingForecasts > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-xs text-white">{pendingForecasts}</span>}
          </button>
        </div>
      )}
      {!draft && tab === "forecasts" ? (
        <ForecastPanel listId={list.id} version={version} onChange={() => void reload()} />
      ) : (
      <>
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, SKU or company"
            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-800"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} /> Hide buy qty 0
        </label>
        {!draft && (
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} /> Only not covered
          </label>
        )}
        <span className="text-xs text-gray-500">{rows.length} shown</span>
      </div>
      <p className="text-xs text-gray-500">
        Max rate colour: <b className="text-green-700">green</b> = at or below expected cost · <b className="text-amber-700">amber</b> = less profit ·{" "}
        <b className="text-red-700">red</b> = above break-even (loss) or above MRP.
        {!draft && " While open the max rate can only be raised."}
      </p>

      {/* Lines */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <ResponsiveTable className="w-full min-w-[1100px] text-sm">
          <thead className="border-b bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-3">Product</th>
              <th className="px-3 py-3 text-right" title="Boxes in open (processing) orders">Ordered</th>
              <th className="px-3 py-3 text-right">Stock</th>
              <th className="px-3 py-3 text-right" title="Given to suppliers on earlier lists, not arrived yet">Coming</th>
              <th className="px-3 py-3">Buy qty</th>
              <th className="px-3 py-3">Max rate</th>
              <th className="px-3 py-3 text-right" title="What customers pay per box after the offer">Break-even</th>
              {draft ? (
                <>
                  <th className="px-3 py-3">MRP</th>
                  <th className="px-3 py-3">Sell price</th>
                </>
              ) : (
                <>
                  <th className="px-3 py-3 text-right">Best offer</th>
                  <th className="px-3 py-3">Covered</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((l) => (
              <Row key={l.id} l={l} draft={draft} reload={reload} />
            ))}
          </tbody>
        </ResponsiveTable>
        {!rows.length && <p className="py-10 text-center text-sm text-gray-500">No products match.</p>}
      </div>
      </>
      )}
    </div>
  );
}

function Row({ l, draft, reload }: { l: Line; draft: boolean; reload: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const save = async (field: string, value: string | number, was: string | number | null) => {
    if (String(value) === String(was ?? "")) return;
    const r = await fetch(`/api/admin/buying/items/${l.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) toast.error(d.message || "Could not save");
    else toast.success("Saved", { duration: 1200 });
    await reload();
  };
  const input = "w-20 rounded-lg border px-2 py-1.5 text-sm";
  const pct = l.requiredQuantity ? Math.min(100, Math.round((l.covered / l.requiredQuantity) * 100)) : 0;
  return (
    <>
      <tr className={l.requiredQuantity === 0 ? "bg-gray-50 text-gray-400" : "hover:bg-gray-50/60"}>
        <td className="px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            {!draft && (
              <button onClick={() => setOpen((v) => !v)} className="text-gray-400 hover:text-gray-700" aria-label="Show offers">
                {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
            )}
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded border border-gray-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {l.image && <img src={l.image} alt="" className="h-full w-full object-contain" />}
            </div>
            <div className="min-w-0">
              <p className="max-w-[16rem] truncate font-medium text-gray-800" title={l.snapshotName}>
                {l.snapshotName}
              </p>
              <p className="text-xs text-gray-500">
                {l.snapshotSku}
                {l.company ? ` · ${l.company}` : ""}
                {l.lastRate != null ? ` · last bought ৳${l.lastRate.toFixed(2)}` : ""}
              </p>
            </div>
          </div>
        </td>
        <td className="px-3 py-2.5 text-right text-gray-700">{l.orderQuantity}</td>
        <td className={`px-3 py-2.5 text-right font-medium ${l.stock < 0 ? "text-red-600" : "text-gray-700"}`}>{l.stock}</td>
        <td className="px-3 py-2.5 text-right text-gray-600">{l.stillComing || ""}</td>
        <td className="px-3 py-2.5">
          <input
            key={l.requiredQuantity}
            type="number"
            min={0}
            step={1}
            defaultValue={l.requiredQuantity}
            onBlur={(e) => save("requiredQuantity", Number(e.target.value), l.requiredQuantity)}
            className={input + " border-gray-300 text-gray-800"}
            aria-label="Buy quantity"
          />
        </td>
        <td className="px-3 py-2.5">
          <input
            key={l.maxRate}
            type="number"
            min={0.01}
            step={0.01}
            defaultValue={l.maxRate.toFixed(2)}
            onBlur={(e) => save("maxRate", Number(e.target.value).toFixed(2), l.maxRate.toFixed(2))}
            className={input + " border-2 font-semibold " + tone(l)}
            aria-label="Max rate"
          />
        </td>
        <td className="px-3 py-2.5 text-right text-gray-700">{money(l.breakEvenPrice)}</td>
        {draft ? (
          <>
            <td className="px-3 py-2.5">
              <input
                key={l.mrp ?? 0}
                type="number"
                step={0.01}
                defaultValue={l.mrp ?? 0}
                onBlur={(e) => save("mrp", Number(e.target.value), l.mrp)}
                className={input + " border-gray-300 text-gray-800"}
                aria-label="MRP"
              />
            </td>
            <td className="px-3 py-2.5">
              <input
                key={l.sellPrice ?? 0}
                type="number"
                step={0.01}
                defaultValue={l.sellPrice ?? 0}
                onBlur={(e) => save("sellPrice", Number(e.target.value), l.sellPrice)}
                className={input + " border-gray-300 text-gray-800"}
                aria-label="Sell price"
              />
            </td>
          </>
        ) : (
          <>
            <td className="px-3 py-2.5 text-right font-semibold text-gray-800">
              {money(l.bestRate)}
              {l.offers.length > 0 && <span className="block text-xs font-normal text-gray-500">{l.offers.length} offer(s)</span>}
            </td>
            <td className="px-3 py-2.5">
              <div className="flex items-center gap-2">
                <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-100">
                  <div className={`h-full rounded-full ${pct >= 100 ? "bg-green-500" : "bg-[#0F9D8F]"}`} style={{ width: pct + "%" }} />
                </div>
                <span className={`text-xs font-medium ${pct >= 100 ? "text-green-700" : "text-gray-600"}`}>
                  {l.covered}/{l.requiredQuantity}
                </span>
                {pct >= 100 && <CheckCircle size={14} className="text-green-600" />}
              </div>
            </td>
          </>
        )}
      </tr>
      {open && !draft && (
        <tr className="bg-gray-50/70">
          <td colSpan={9} className="px-12 pb-3 pt-1">
            {l.offers.length === 0 ? (
              <p className="py-2 text-xs text-gray-500">No offers yet.</p>
            ) : (
              <ResponsiveTable className="w-full max-w-3xl text-xs">
                <thead className="text-left uppercase text-gray-500">
                  <tr>
                    <th className="py-1.5">#</th>
                    <th>Supplier</th>
                    <th>Rate</th>
                    <th>Offered</th>
                    <th>Gets</th>
                    <th>Amount</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-gray-700">
                  {l.offers.map((o, i) => (
                    <tr key={o.id} className={o.allocated ? "" : "text-gray-400"}>
                      <td className="py-1.5">{i + 1}</td>
                      <td className="font-medium">
                        {o.vendorName}
                        {o.extra && <span className="ml-1 rounded bg-teal-50 px-1 text-[10px] text-teal-700">extra (forecast)</span>}
                      </td>
                      <td>{money(o.rate)}</td>
                      <td>{o.quantity}</td>
                      <td className={o.allocated ? "font-semibold text-green-700" : ""}>{o.allocated}</td>
                      <td>{money((paisa(o.rate) * o.allocated) / 100)}</td>
                      <td>{new Date(o.createdAt).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            )}
            <p className="mt-1 flex items-center gap-1 text-[11px] text-gray-500">
              <Truck size={12} /> Cheapest rate gets boxes first; same rate → earlier offer first.
            </p>
          </td>
        </tr>
      )}
    </>
  );
}
