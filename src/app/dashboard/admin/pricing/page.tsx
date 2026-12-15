"use client";
// Admin > Pricing, kept simple.
// Two settings; prices are protected automatically when the cost goes up.
// "Needs attention" lists only what the system cannot fix alone, each with one clear action.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import Link from "next/link";
import { EyeOff, Pencil, Percent, Undo2, Wand2, X } from "lucide-react";
import EditProductModal from "@/components/admin/EditProductModal";
import BulkPriceModal from "@/components/admin/BulkPriceModal";
import ProductFilters, { describeFilters, emptyFilters, filterQuery, targetFilter, useFacets, type Filters } from "@/components/admin/ProductFilters";

type Settings = { minMargin: number; newProductDiscount: number | null };
type Analysis = { status: string; cost: number; price: number; mrp: number; margin: number | null; minMargin: number; floor: number | null; fixPrice: number | null };
type Report = { id: string; price: number; seller: string | null; note: string | null; createdAt: string };
type Item = {
  kind: "BELOW_MIN" | "COST_TOO_HIGH" | "NO_PRICE" | "CHEAPER_ELSEWHERE";
  product: { id: string; name: string; sku: string; status: boolean; brand: { name: string } | null; generic: { name: string } | null };
  analysis: Analysis;
  reports: Report[];
};
type Attention = { settings: Settings; counts: Record<string, number>; total: number; fixable: number; noCost: number; items: Item[] };

const taka = (n: number | null | undefined) => (n == null ? "—" : `৳${n.toFixed(2)}`);
const KIND: Record<Item["kind"], { text: string; tone: string }> = {
  BELOW_MIN: { text: "Profit too low", tone: "bg-amber-100 text-amber-800" },
  COST_TOO_HIGH: { text: "Cost too close to MRP", tone: "bg-red-100 text-red-800" },
  NO_PRICE: { text: "No price", tone: "bg-gray-200 text-gray-800" },
  CHEAPER_ELSEWHERE: { text: "Customer saw it cheaper", tone: "bg-purple-100 text-purple-800" },
};

export default function PricingPage() {
  const [tab, setTab] = useState<"attention" | "bulk" | "history">("attention");
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "bulk" || t === "history") setTab(t);
    void fetch("/api/admin/pricing/settings", { cache: "no-store" }).then(async (r) => r.ok && setSettings(await r.json()));
  }, []);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-800">Pricing</h1>
        <p className="mt-1 text-sm text-gray-600">
          Prices look after themselves: when a purchase raises the cost, any price under the minimum profit is raised automatically. Below
          is only what needs you. To edit a price, use <Link href="/dashboard/admin/products" className="text-[#156A98] underline">Products</Link> or ✏️.
        </p>
      </div>
      {settings && <SettingsCard value={settings} onSaved={setSettings} />}
      <div className="flex flex-wrap gap-2">
        {([
          ["attention", "Needs attention"],
          ["bulk", "Bulk change"],
          ["history", "History"],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === k ? "bg-[#0F9D8F] text-white" : "bg-white text-gray-700 shadow-sm hover:bg-gray-50"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "attention" && <NeedsAttention key={JSON.stringify(settings)} />}
      {tab === "bulk" && <BulkChanges />}
      {tab === "history" && <History />}
    </div>
  );
}

/** The only two pricing settings */
function SettingsCard({ value, onSaved }: { value: Settings; onSaved: (s: Settings) => void }) {
  const [min, setMin] = useState(String(value.minMargin));
  const [disc, setDisc] = useState(value.newProductDiscount == null ? "" : String(value.newProductDiscount));
  const dirty = min !== String(value.minMargin) || disc !== (value.newProductDiscount == null ? "" : String(value.newProductDiscount));
  const save = async () => {
    const r = await fetch("/api/admin/pricing/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ minMargin: Number(min), newProductDiscount: disc.trim() === "" ? null : Number(disc) }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not save");
    toast.success("Saved");
    onSaved(d);
  };
  const box = "w-20 rounded border border-gray-300 px-2 py-1 text-black";
  return (
    <section className="flex flex-wrap items-end gap-x-8 gap-y-3 rounded-xl bg-white p-5 shadow">
      <label className="text-sm text-gray-700">
        <div className="font-medium text-gray-800">Minimum profit on cost</div>
        <input className={box} type="number" step="0.01" min="0" value={min} onChange={(e) => setMin(e.target.value)} /> %
        <div className="mt-1 text-xs text-gray-500">Cost ৳100 → lowest price ৳{(100 + Number(min || 0)).toFixed(2)}</div>
      </label>
      <label className="text-sm text-gray-700">
        <div className="font-medium text-gray-800">New products: price = MRP −</div>
        <input className={box} type="number" step="0.01" min="0" value={disc} placeholder="off" onChange={(e) => setDisc(e.target.value)} /> %
        <div className="mt-1 text-xs text-gray-500">{disc.trim() === "" ? "Off: you type the price of new products" : `MRP ৳100 → ৳${(100 - Number(disc)).toFixed(2)} (never under the minimum)`}</div>
      </label>
      <button disabled={!dirty} onClick={save} className="rounded-lg bg-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
        Save
      </button>
    </section>
  );
}

function problem(i: Item) {
  const a = i.analysis;
  if (i.kind === "BELOW_MIN") return `Profit ${a.margin?.toFixed(2)}%, minimum is ${a.minMargin}%.`;
  if (i.kind === "COST_TOO_HIGH") return `Cost ${taka(a.cost)} + ${a.minMargin}% is above MRP ${taka(a.mrp)}. Buy it cheaper, or hide it.`;
  if (i.kind === "NO_PRICE")
    return a.fixPrice != null ? "No price yet: customers cannot see it." : a.mrp > 0 ? "No price yet: customers cannot see it. Set it with ✏️." : "No price and no MRP: set them with ✏️.";
  const low = Math.min(...i.reports.map((r) => r.price));
  return `${i.reports.length} customer report(s): seen at ${taka(low)}. Our price ${taka(a.price)}.`;
}

function NeedsAttention() {
  const facets = useFacets();
  const [filters, setFilters] = useState<Filters>({ ...emptyFilters, sort: "urgent", dir: "asc" });
  const [kind, setKind] = useState("");
  const [data, setData] = useState<Attention | null>(null);
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/pricing/attention?${filterQuery({ ...filters, price: "", kind })}`, { cache: "no-store" });
    if (!r.ok) return toast.error("Could not load");
    setData(await r.json());
  }, [filters, kind]);
  useEffect(() => void load(), [load]);

  const fix = async (ids: string[], what: string) => {
    if (!ids.length) return;
    if (ids.length > 1 && !confirm(`${what}?`)) return;
    setBusy(true);
    const r = await fetch("/api/admin/pricing/fix", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productIds: ids }) });
    setBusy(false);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not fix");
    toast.success(`${d.fixed} price(s) set`);
    void load();
  };
  const hide = async (id: string) => {
    const r = await fetch(`/api/admin/products/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: false }) });
    if (!r.ok) return toast.error("Could not hide");
    toast.success("Hidden from customers");
    void load();
  };
  const dismiss = async (productId: string) => {
    const r = await fetch(`/api/admin/pricing/reports?productId=${productId}`, { method: "DELETE" });
    if (!r.ok) return toast.error("Could not dismiss");
    void load();
  };

  const items = data?.items ?? [];
  const fixable = items.filter((i) => i.analysis.fixPrice != null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["", "BELOW_MIN", "COST_TOO_HIGH", "NO_PRICE", "CHEAPER_ELSEWHERE"] as const).map((k) => (
          <button
            key={k || "all"}
            onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-sm ${kind === k ? "ring-2 ring-[#0F9D8F]" : ""} ${k ? KIND[k].tone : "bg-gray-100 text-gray-800"}`}
          >
            {k ? KIND[k].text : "All"} ({k ? data?.counts[k] ?? 0 : data?.total ?? 0})
          </button>
        ))}
        {fixable.length > 0 && (
          <button
            disabled={busy}
            onClick={() => fix(fixable.map((i) => i.product.id), `Set ${fixable.length} price(s) to the lowest allowed price (cost + minimum profit)`)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            <Wand2 size={15} /> Fix all {fixable.length}
          </button>
        )}
      </div>
      <ProductFilters value={filters} onChange={setFilters} facets={facets} show={{ status: true, price: false }} extraSorts={[["urgent", "Most urgent"]]} />
      {data && data.noCost > 0 && (
        <p className="text-sm text-gray-600">
          {data.noCost} product(s) have no cost yet, so their profit cannot be checked. They get a cost automatically at their first purchase.{" "}
          <Link href="/dashboard/admin/products?price=NO_COST" className="text-[#156A98] underline">See them</Link>
        </p>
      )}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full min-w-[1000px] text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-left text-xs uppercase text-gray-600">
              {["Product", "Problem", "Cost", "MRP", "Price now", ""].map((h) => (
                <th key={h} className="px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y text-gray-700">
            {!data && (
              <tr><td colSpan={6} className="px-3 py-6 text-center text-gray-500">Loading…</td></tr>
            )}
            {data && items.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-10 text-center text-gray-500">Nothing needs you. 🎉</td></tr>
            )}
            {items.map((i) => {
              const a = i.analysis;
              return (
                <tr key={i.product.id + i.kind} className="align-top">
                  <td className="px-3 py-3">
                    <button onClick={() => setEditId(i.product.id)} className="group flex items-start gap-1 text-left font-medium text-gray-900 hover:text-[#156A98]" title="Edit product and price">
                      {i.product.name} <Pencil size={13} className="mt-1 shrink-0 text-gray-400 group-hover:text-[#156A98]" />
                    </button>
                    <div className="text-xs text-gray-500">
                      {i.product.sku} · {i.product.brand?.name ?? "—"}
                      {!i.product.status && " · hidden"}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${KIND[i.kind].tone}`}>{KIND[i.kind].text}</span>
                    <div className="mt-1 text-xs text-gray-600">{problem(i)}</div>
                  </td>
                  <td className="px-3 py-3">{a.cost > 0 ? taka(a.cost) : "—"}</td>
                  <td className="px-3 py-3">{a.mrp > 0 ? taka(a.mrp) : "—"}</td>
                  <td className="px-3 py-3">{a.price > 0 ? taka(a.price) : "—"}</td>
                  <td className="space-y-1 px-3 py-3 text-right">
                    {a.fixPrice != null && (
                      <button disabled={busy} onClick={() => fix([i.product.id], "")} className="w-36 rounded bg-[#0F9D8F] px-3 py-1 text-white disabled:opacity-50">
                        Set {taka(a.fixPrice)}
                      </button>
                    )}
                    {i.kind === "COST_TOO_HIGH" && i.product.status && (
                      <button onClick={() => hide(i.product.id)} className="inline-flex w-36 items-center justify-center gap-1 rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50">
                        <EyeOff size={14} /> Hide product
                      </button>
                    )}
                    {i.kind === "CHEAPER_ELSEWHERE" && (
                      <button onClick={() => dismiss(i.product.id)} className="inline-flex w-36 items-center justify-center gap-1 rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50">
                        <X size={14} /> Checked, dismiss
                      </button>
                    )}
                    {a.fixPrice == null && i.kind !== "CHEAPER_ELSEWHERE" && i.kind !== "COST_TOO_HIGH" && (
                      <button onClick={() => setEditId(i.product.id)} className="w-36 rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50">
                        Set price
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data && data.total > items.length && <p className="text-xs text-gray-500">Showing the first {items.length}. Use the filters to see the rest.</p>}
      <EditProductModal isOpen={!!editId} productId={editId} onClose={() => setEditId(null)} onSuccess={() => void load()} />
    </div>
  );
}

const WHY: Record<string, string> = {
  MANUAL: "Edited by hand",
  BULK: "Bulk change",
  UNDO: "Bulk change undone",
  AUTO: "Automatic",
  LOW_MARGIN: "Raised to minimum profit",
  HIGH_MARGIN: "Approved (old system)",
  ABOVE_MARKET: "Approved (old system)",
  LOSS: "Approved (old system)",
};

function History() {
  const [rows, setRows] = useState<
    { id: string; oldPrice: number; newPrice: number; cost: number; reason: string; createdAt: string; product: { name: string; sku: string } }[]
  >([]);
  const [autoOnly, setAutoOnly] = useState(false);
  useEffect(() => {
    void (async () => {
      const r = await fetch(`/api/admin/pricing/history${autoOnly ? "?reason=AUTO" : ""}`, { cache: "no-store" });
      if (r.ok) setRows(await r.json());
    })();
  }, [autoOnly]);
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={autoOnly} onChange={(e) => setAutoOnly(e.target.checked)} />
        Only changes made automatically / by Fix
      </label>
      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full min-w-[800px] text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-left text-xs uppercase text-gray-600">
              {["Date", "Product", "Old", "New", "Cost then", "Profit", "Why"].map((h) => (
                <th key={h} className="px-3 py-2">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y text-gray-700">
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap px-3 py-2">{new Date(c.createdAt).toLocaleString()}</td>
                <td className="px-3 py-2">{c.product.name}</td>
                <td className="px-3 py-2">{c.oldPrice > 0 ? taka(c.oldPrice) : "—"}</td>
                <td className={`px-3 py-2 font-medium ${c.newPrice > c.oldPrice ? "text-red-600" : "text-green-700"}`}>{taka(c.newPrice)}</td>
                <td className="px-3 py-2">{c.cost > 0 ? taka(c.cost) : "—"}</td>
                <td className="px-3 py-2">{c.cost > 0 ? `${(((c.newPrice - c.cost) / c.cost) * 100).toFixed(2)}%` : "—"}</td>
                <td className="px-3 py-2 text-xs">{WHY[c.reason] ?? c.reason}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-6 text-center text-gray-500">No price changes yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type Batch = { id: string; description: string; count: number; createdAt: string; undoneAt: string | null };

/** Bulk rule on a filtered set ("all MEDICINE at 18% off MRP") + every bulk change so far, with Undo */
function BulkChanges() {
  const facets = useFacets();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [matching, setMatching] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [batches, setBatches] = useState<Batch[] | null>(null);

  const loadBatches = useCallback(async () => {
    const r = await fetch("/api/admin/pricing/bulk/batches", { cache: "no-store" });
    if (r.ok) setBatches(await r.json());
  }, []);
  useEffect(() => void loadBatches(), [loadBatches]);
  useEffect(() => {
    setMatching(null);
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/catalog?${filterQuery({ ...targetFilter(filters), pageSize: "10" })}`, { cache: "no-store" });
      if (r.ok) setMatching((await r.json()).total);
    }, 200);
    return () => clearTimeout(t);
  }, [filters]);

  const target = useMemo(() => ({ filter: targetFilter(filters) }), [filters]);
  const text = describeFilters(filters, facets);
  const undo = async (b: Batch) => {
    if (!confirm(`Undo "${b.description}"?\n\nPrices changed again after this are left as they are.`)) return;
    const r = await fetch(`/api/admin/pricing/bulk/${b.id}/undo`, { method: "POST" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not undo");
    toast.success(`${d.reverted} price(s) put back${d.keptBecauseChangedAgain ? `, ${d.keptBecauseChangedAgain} left (changed again since)` : ""}`);
    void loadBatches();
  };

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl bg-white p-5 shadow">
        <h2 className="font-semibold text-gray-800">New bulk change</h2>
        <p className="text-sm text-gray-600">
          Pick products with the filters (e.g. Category MEDICINE, or one company), then e.g. &quot;18% off MRP&quot; or &quot;raise 1%&quot;.
          You will see every new price before anything is saved. To pick products one by one, tick them in{" "}
          <Link href="/dashboard/admin/products" className="text-[#156A98] underline">Products</Link>.
        </p>
        <ProductFilters value={filters} onChange={setFilters} facets={facets} show={{ status: true, price: true, sort: false }} />
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-700">
            {matching == null ? "Counting…" : <><span className="font-semibold">{matching}</span> product(s) {text ? `match: ${text}` : "(no filter: ALL products)"}</>}
          </span>
          <button
            disabled={!matching}
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            <Percent size={15} /> Change prices of these {matching ?? ""} products…
          </button>
        </div>
      </section>
      <BulkPriceModal
        isOpen={open}
        onClose={() => setOpen(false)}
        target={target}
        targetLabel={text ? `All ${matching ?? 0} products matching: ${text}` : `ALL ${matching ?? 0} products`}
        onDone={() => void loadBatches()}
      />

      <section className="overflow-x-auto rounded-xl bg-white shadow">
        <h2 className="px-5 pt-4 font-semibold text-gray-800">Bulk changes made</h2>
        <table className="mt-2 w-full min-w-[700px] text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-left text-xs uppercase text-gray-600">
              {["Date", "What", "Prices changed", ""].map((h) => (
                <th key={h} className="px-4 py-2">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y text-gray-700">
            {batches?.map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap px-4 py-2">{new Date(b.createdAt).toLocaleString()}</td>
                <td className="px-4 py-2">{b.description}</td>
                <td className="px-4 py-2">{b.count}</td>
                <td className="px-4 py-2 text-right">
                  {b.undoneAt ? (
                    <span className="text-xs text-gray-500">Undone {new Date(b.undoneAt).toLocaleString()}</span>
                  ) : (
                    <button onClick={() => undo(b)} className="inline-flex items-center gap-1 rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50">
                      <Undo2 size={14} /> Undo
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {batches && batches.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-500">No bulk changes yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
