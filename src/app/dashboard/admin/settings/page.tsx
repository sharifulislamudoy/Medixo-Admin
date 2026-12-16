"use client";
// Admin > Settings: order offer, monthly offer, when a customer counts as inactive.
// A change applies to orders processed from now on; orders already processed keep their terms.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { BadgePercent, CalendarClock, Gift } from "lucide-react";

type S = {
  orderOfferMin: number;
  orderOfferPercent: number;
  monthlyOfferEnabled: boolean;
  monthlyOfferMin: number;
  monthlyOfferPercent: number;
  inactiveAfterDays: number;
};

const box = "w-32 rounded-lg border border-gray-300 px-3 py-2 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30";
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function SettingsPage() {
  const [saved, setSaved] = useState<S | null>(null);
  const [f, setF] = useState<Record<keyof S, string | boolean> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: S) => {
        setSaved(s);
        setF({ ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === "boolean" ? v : String(v)])) } as Record<keyof S, string | boolean>);
      })
      .catch(() => toast.error("Could not load settings"));
  }, []);
  if (!f || !saved) return <div className="h-64 animate-pulse rounded-xl bg-white" />;

  const n = (k: keyof S) => Number(f[k]);
  const set = (k: keyof S) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const dirty = (Object.keys(saved) as (keyof S)[]).some((k) => String(saved[k]) !== String(f[k]));

  const save = async () => {
    setBusy(true);
    const body = Object.fromEntries((Object.keys(saved) as (keyof S)[]).map((k) => [k, typeof f[k] === "boolean" ? f[k] : Number(f[k])]));
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast.error(d.message || "Could not save");
    setSaved(d);
    toast.success("Saved. Applies to orders processed from now on.");
  };

  // worked example: an order of min + 1000, customer returns 1500
  const ex = n("orderOfferMin") + 1000;
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-800">Settings</h1>
        <p className="mt-1 text-sm text-gray-600">Changes apply to orders processed from now on. Orders already processed keep the terms they were processed with.</p>
      </div>

      <section className="space-y-4 rounded-xl bg-white p-6 shadow">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-800">
          <BadgePercent size={20} className="text-[#0F9D8F]" /> Order offer
        </h2>
        <div className="flex flex-wrap items-end gap-6">
          <label className="text-sm text-gray-700">
            Orders above
            <div className="mt-1 flex items-center gap-1">৳ <input className={box} type="number" min="0" step="1" value={String(f.orderOfferMin)} onChange={set("orderOfferMin")} /></div>
          </label>
          <label className="text-sm text-gray-700">
            get
            <div className="mt-1 flex items-center gap-1"><input className={box} type="number" min="0" max="50" step="0.1" value={String(f.orderOfferPercent)} onChange={set("orderOfferPercent")} /> % off</div>
          </label>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-600">
          <li>Products we could not supply, left out in packing, or returned because of our mistake never cost the customer the offer.</li>
          <li>
            Products the customer returns by choice count against it. Example: order {tk(ex)}, customer returns {tk(1500)} → {tk(ex - 1500)}{" "}
            {ex - 1500 > n("orderOfferMin") ? `still above ${tk(n("orderOfferMin"))}: offer stays` : `not above ${tk(n("orderOfferMin"))}: no offer`}.
          </li>
          <li>The % is taken on what the customer keeps. Set 0% to stop the offer.</li>
        </ul>
      </section>

      <section className="space-y-4 rounded-xl bg-white p-6 shadow">
        <div className="flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-800">
            <Gift size={20} className="text-[#0F9D8F]" /> Monthly offer
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
            <input type="checkbox" checked={!!f.monthlyOfferEnabled} onChange={set("monthlyOfferEnabled")} className="h-5 w-5 accent-[#0F9D8F]" />
            {f.monthlyOfferEnabled ? "On" : "Off"}
          </label>
        </div>
        <div className={`flex flex-wrap items-end gap-6 ${f.monthlyOfferEnabled ? "" : "opacity-50"}`}>
          <label className="text-sm text-gray-700">
            Delivered in a month at least
            <div className="mt-1 flex items-center gap-1">৳ <input className={box} type="number" min="0" step="1000" value={String(f.monthlyOfferMin)} onChange={set("monthlyOfferMin")} /></div>
          </label>
          <label className="text-sm text-gray-700">
            → next month&apos;s first order gets
            <div className="mt-1 flex items-center gap-1"><input className={box} type="number" min="0" max="50" step="0.1" value={String(f.monthlyOfferPercent)} onChange={set("monthlyOfferPercent")} /> % off</div>
          </label>
        </div>
        <p className="text-sm text-gray-600">
          Counted on delivered orders (after returns). Once a month per shop, on top of the order offer. Customers see their progress in the app.
        </p>
      </section>

      <section className="space-y-4 rounded-xl bg-white p-6 shadow">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-800">
          <CalendarClock size={20} className="text-[#0F9D8F]" /> Customer activity
        </h2>
        <label className="text-sm text-gray-700">
          A regular customer is <b>inactive</b> after
          <div className="mt-1 flex items-center gap-1"><input className={box} type="number" min="3" max="365" step="1" value={String(f.inactiveAfterDays)} onChange={set("inactiveAfterDays")} /> days without an order</div>
        </label>
        <p className="text-sm text-gray-600">
          Regular = 3 or more orders in the 90 days before their last order. &quot;Slowing down&quot; = last 30 days under half of their usual month. Both are listed in Customers and on the dashboard.
        </p>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <button disabled={!dirty || busy} onClick={save} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-6 py-2.5 font-medium text-white shadow-md disabled:opacity-40">
          {busy ? "Saving…" : "Save settings"}
        </button>
      </div>
    </div>
  );
}
