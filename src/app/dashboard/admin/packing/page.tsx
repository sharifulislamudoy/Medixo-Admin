"use client";
// Packing list: every product's total boxes per delivery code, so the packers collect a code's boxes in one go.
// Print opens /print/packing, one code per sheet.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, Printer, RefreshCw } from "lucide-react";
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { dayText, dhakaDay, slotName, type Run } from "@/lib/delivery-slot";
import { codeKey, codeName, loadPackingList, plural, type PackingList, type Stage } from "@/lib/packing";

const STAGES: { value: Stage; label: string }[] = [
  { value: "PROCESSING", label: "Waiting to dispatch" },
  { value: "SHIPPED", label: "Already dispatched" },
];
const SLOTS: Run["slot"][] = ["MORNING", "EVENING", "ALL"];

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-gray-700">{label}</p>
      <div className="inline-flex overflow-hidden rounded-lg border border-gray-300" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`px-3 py-2 text-sm font-medium ${value === o.value ? "bg-[#0F9D8F] text-white" : "bg-white text-gray-700 hover:bg-gray-50"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PackingPage() {
  const [stage, setStage] = useState<Stage>("PROCESSING");
  const [slot, setSlot] = useState<Run["slot"]>("ALL");
  const [day, setDay] = useState(dhakaDay());
  const [list, setList] = useState<PackingList | null>(null);
  const [error, setError] = useState("");
  /** codeKey of the chosen delivery code; "" = all */
  const [code, setCode] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(
    (signal?: AbortSignal) => {
      if (!day) return;
      setList(null);
      setError("");
      loadPackingList({ stage, slot, day }, signal)
        .then(setList)
        .catch((e) => !signal?.aborted && setError(e instanceof Error ? e.message : "Could not load the packing list"));
    },
    [stage, slot, day],
  );
  useEffect(() => {
    const c = new AbortController();
    load(c.signal);
    return () => c.abort();
  }, [load]);

  // a code chosen for one delivery may have no orders in the next: then its choice stays and the list says so
  const codes = list?.codes.filter((c) => !code || codeKey(c) === code) ?? [];
  const chosen = list?.codes.find((c) => codeKey(c) === code);

  const print = (code?: string) =>
    window.open(`/print/packing?${new URLSearchParams({ stage, slot, day, ...(code ? { code } : {}) })}`, "_blank");

  return (
    <div className="space-y-6 text-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Packing list</h1>
          <p className="mt-1 text-sm text-gray-500">Total boxes of every product for each delivery code. Collect a code&apos;s boxes together, then pack them invoice by invoice.</p>
        </div>
        <button
          type="button"
          onClick={() => print(code)}
          disabled={!codes.length}
          className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-semibold text-white shadow hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Printer size={16} /> {chosen ? `Print ${codeName(chosen)}` : "Print all codes"}
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl bg-white p-4 shadow">
        <Choice label="Orders" options={STAGES} value={stage} onChange={setStage} />
        <label className="text-sm font-medium text-gray-700">
          {stage === "SHIPPED" ? "Dispatched on" : "Delivery day"}
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="mt-1 block rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30"
          />
        </label>
        <Choice label="Delivery" options={SLOTS.map((s) => ({ value: s, label: s === "ALL" ? "Both" : slotName(s) }))} value={slot} onChange={setSlot} />
        <label className="text-sm font-medium text-gray-700">
          Delivery code
          <select
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="mt-1 block rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30"
          >
            <option value="">All codes</option>
            {list?.codes.map((c) => (
              <option key={codeKey(c)} value={codeKey(c)}>
                {codeName(c)}
              </option>
            ))}
            {code && !chosen && <option value={code}>{list ? "Chosen code (no orders)" : "…"}</option>}
          </select>
        </label>
        <button type="button" onClick={() => load()} className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {list && list.notProcessed > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {plural(list.notProcessed, "order")} of this delivery {list.notProcessed === 1 ? "is" : "are"} still Pending and not counted here. Process {list.notProcessed === 1 ? "it" : "them"} first, then print.
        </p>
      )}
      {list && list.nextDay && (
        <p className="text-sm text-gray-600">
          {plural(list.later, "order")} for a later day {list.later === 1 ? "is" : "are"} not counted here.{" "}
          <button type="button" onClick={() => setDay(list.nextDay!)} className="font-medium text-[#156A98] underline">
            Show {dayText(list.nextDay)}
          </button>
        </p>
      )}
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!day && <p className="text-sm text-gray-600">Choose a day.</p>}
      {day && !list && !error && <div className="h-40 animate-pulse rounded-xl bg-gray-100" />}
      {list && !codes.length && <p className="rounded-xl bg-white p-6 text-center text-gray-500 shadow">No orders to pack for this choice.</p>}

      {codes.map((c) => {
        const key = codeKey(c);
        const shown = open === key;
        return (
          <section key={key} className="rounded-xl bg-white shadow">
            <div className="flex flex-wrap items-center gap-3 p-4">
              <button type="button" onClick={() => setOpen(shown ? null : key)} aria-expanded={shown} className="flex min-w-0 basis-full items-center gap-3 text-left sm:flex-1 sm:basis-0">
                <ChevronDown size={18} className={`shrink-0 text-gray-400 transition-transform ${shown ? "rotate-180" : ""}`} />
                <span className="min-w-0">
                  <span className="block text-lg font-bold">{codeName(c)}</span>
                  <span className="block text-sm text-gray-500">
                    {c.code ? c.deliveryMen.join(", ") || "No delivery man" : "These shops need a delivery code before dispatch"}
                  </span>
                </span>
              </button>
              <p className="text-sm text-gray-600">
                <b className="text-gray-900">{plural(c.boxes, "box")}</b> · {plural(c.products.length, "product")} · {plural(c.invoices.length, "invoice")}
              </p>
              {!c.code && (
                <Link href="/dashboard/admin/users" className="text-sm font-medium text-[#156A98] underline">
                  Give a code
                </Link>
              )}
              <button type="button" onClick={() => print(key)} className="flex items-center gap-2 rounded-lg border border-[#0F9D8F] px-3 py-1.5 text-sm font-medium text-[#0b7268] hover:bg-[#0F9D8F]/10">
                <Printer size={15} /> Print
              </button>
            </div>
            {shown && (
              <div className="border-t border-gray-200">
                <ResponsiveTable className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2">#</th>
                      <th className="px-4 py-2">Product</th>
                      <th className="px-4 py-2">Company</th>
                      <th className="px-4 py-2 text-right">Invoices</th>
                      <th className="px-4 py-2 text-right">Total boxes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {c.products.map((p, i) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2 text-gray-500">{i + 1}</td>
                        <td className="px-4 py-2 font-medium">{p.name}</td>
                        <td className="px-4 py-2 text-gray-600">{p.company ?? "—"}</td>
                        <td className="px-4 py-2 text-right text-gray-600">{p.invoices}</td>
                        <td className="px-4 py-2 text-right text-base font-bold">{p.boxes}</td>
                      </tr>
                    ))}
                  </tbody>
                </ResponsiveTable>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
