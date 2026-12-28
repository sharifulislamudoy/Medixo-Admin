"use client";
// Admin > Home Sections: the built-in sections whose products the admin controls.
// Each one fills itself by a rule, or shows exactly the products picked here.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import ProductSelector from "@/components/admin/ProductSelector";

type Key = "PROFITABLE" | "BRAND_LEADER" | "SPECIAL_OFFER";
type Block = { key: Key; isVisible: boolean; mode: "AUTO" | "PICK"; minDiscount: number; productIds: string[] };
type Data = { blocks: Block[]; discounts: Record<string, number> };

const TEXT: Record<Key, { title: string; auto: string; about: string }> = {
  PROFITABLE: { title: "Profitable Products", auto: "By discount", about: "Products with at least this discount off MRP. The highest discounts come first; the home page shows 20." },
  BRAND_LEADER: { title: "Brand Leader Products", auto: "Automatic", about: "The best-selling product of each generic (last 180 days), when more than one company makes that generic." },
  SPECIAL_OFFER: { title: "Special Offers", auto: "Automatic", about: "The 10 biggest discounts that are not already under Profitable Products." },
};

export default function HomeBlocks() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const r = await fetch("/api/admin/home-blocks", { cache: "no-store" });
      if (!r.ok) throw new Error();
      setData(await r.json());
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (failed)
    return (
      <p className="text-gray-600">
        Could not load these sections. <button onClick={load} className="text-[#156A98] underline">Try again</button>
      </p>
    );
  if (!data) return <p className="text-gray-500">Loading...</p>;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
      {data.blocks.map((b) => <BlockCard key={b.key} saved={b} discounts={data.discounts} />)}
    </div>
  );
}

function BlockCard({ saved, discounts }: { saved: Block; discounts: Record<string, number> }) {
  const [last, setLast] = useState(saved);
  const [b, setB] = useState(saved);
  const [saving, setSaving] = useState(false);
  const text = TEXT[b.key];
  const changed = JSON.stringify(b) !== JSON.stringify(last);
  const matches = useMemo(
    () => Object.entries(discounts).reduce((n, [d, count]) => (Number(d) > 0 && Number(d) >= b.minDiscount ? n + count : n), 0),
    [discounts, b.minDiscount],
  );

  const save = async () => {
    setSaving(true);
    try {
      const r = await fetch(`/api/admin/home-blocks/${b.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(b),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.message ?? "Could not save.");
      setLast(b);
      toast.success(`${text.title} saved`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl bg-white p-5 shadow">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-gray-900">{text.title}</h3>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={b.isVisible} onChange={(e) => setB({ ...b, isVisible: e.target.checked })} /> Show
        </label>
      </div>

      <div className="grid grid-cols-2 rounded-lg bg-gray-100 p-1 text-sm">
        {(["AUTO", "PICK"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={b.mode === mode}
            onClick={() => setB({ ...b, mode })}
            className={`rounded-md px-3 py-1.5 font-medium ${b.mode === mode ? "bg-white text-[#0b7268] shadow-sm" : "text-gray-600"}`}
          >
            {mode === "AUTO" ? text.auto : "Pick products"}
          </button>
        ))}
      </div>

      {b.mode === "PICK" ? (
        <>
          <ProductSelector selected={b.productIds} onChange={(productIds) => setB({ ...b, productIds })} />
          {b.key === "SPECIAL_OFFER" && <p className="text-sm text-gray-600">Customers get one notification when you save with new products added.</p>}
        </>
      ) : (
        <>
          <p className="text-sm text-gray-600">{text.about}</p>
          {b.key === "PROFITABLE" && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
              <label htmlFor="min-discount">Discount at least</label>
              <input
                id="min-discount"
                type="number"
                min={1}
                max={100}
                value={b.minDiscount || ""}
                onChange={(e) => setB({ ...b, minDiscount: Number(e.target.value) })}
                className="w-20 rounded-lg border border-gray-300 px-3 py-1.5"
              />
              <span>%</span>
              <span className={`w-full ${matches ? "text-gray-500" : "text-amber-700"}`}>
                {matches ? `${matches} product(s) match now.` : "No product has this discount now, so the section stays hidden."}
              </span>
            </div>
          )}
        </>
      )}

      <button
        type="button"
        onClick={save}
        disabled={!changed || saving}
        className="w-full rounded-lg bg-[#0F9D8F] py-2 font-semibold text-white hover:bg-[#0C7D72] disabled:opacity-50"
      >
        {saving ? "Saving..." : changed ? "Save" : "Saved"}
      </button>
    </section>
  );
}
