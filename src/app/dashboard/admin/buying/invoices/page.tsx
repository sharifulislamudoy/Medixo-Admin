"use client";
// Buying > Supplier invoices. One invoice per buying list per supplier (made when the list closes).
// PENDING = goods not checked yet: nothing is in stock. When the goods are checked at the office,
// write how many arrived (default: all) and Confirm: stock goes up at the invoice rate, the
// supplier's dues go up by the same amount, and anything that did not come is recorded as short.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeft, CheckCircle, FileText, Printer, Search } from "lucide-react";

type Line = {
  sl: number;
  offerId: string;
  product: string;
  sku: string;
  company: string | null;
  unit: string;
  extra: boolean;
  quantity: number;
  ordered: number;
  received: number;
  short: number;
  outstanding: number;
  mrp: number | null;
  percentOffMrp: number | null;
  rate: number;
  amount: number;
};
type Invoice = {
  id: string;
  listId: string;
  listNo: string;
  date: string;
  vendorId: string;
  vendorName: string;
  vendor?: { name: string; shopName: string | null; phone: string | null; address: string | null };
  status: "PENDING" | "CONFIRMED";
  lines: Line[];
  subtotal: number;
  receivedValue: number;
  outstandingBoxes: number;
  shortBoxes: number;
};
type Paper = "a4" | "80" | "58";
const PAPERS: { v: Paper; label: string }[] = [
  { v: "a4", label: "A4 paper" },
  { v: "80", label: "Thermal 80 mm" },
  { v: "58", label: "Thermal 58 mm" },
];
// printable width of a thermal roll (the head is narrower than the paper)
const ROLL_WIDTH: Record<Exclude<Paper, "a4">, string> = { "80": "72mm", "58": "48mm" };

const tk = (n: number) => "৳" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const paisa = (n: number) => Math.round(n * 100);

function InvoiceCard({
  inv,
  reload,
  onPrint,
  hiddenInPrint,
  pageBreak,
  paper,
}: {
  inv: Invoice;
  reload: () => Promise<void>;
  onPrint: () => void;
  hiddenInPrint: boolean;
  pageBreak: boolean;
  paper: Paper;
}) {
  const pending = inv.status === "PENDING";
  const [arrived, setArrived] = useState<Record<string, string>>(() => Object.fromEntries(inv.lines.map((l) => [l.offerId, String(l.outstanding)])));
  const [busy, setBusy] = useState(false);
  // what will be paid if confirmed as written now
  const willPay =
    inv.lines.reduce((s, l) => s + paisa(l.rate) * (l.received + (pending ? Math.min(l.outstanding, Math.max(0, Number(arrived[l.offerId] || 0))) : 0)), 0) / 100;
  const shortNow = pending ? inv.lines.reduce((s, l) => s + Math.max(0, l.outstanding - Math.max(0, Number(arrived[l.offerId] || 0))), 0) : 0;

  const confirm = async () => {
    for (const l of inv.lines) {
      const n = Number(arrived[l.offerId] || 0);
      if (!Number.isInteger(n) || n < 0 || n > l.outstanding) return toast.error(`${l.product}: arrived must be 0 to ${l.outstanding}`);
    }
    if (!window.confirm(`Confirm ${inv.vendorName}'s goods? Stock goes up now${shortNow ? `, ${shortNow} box(es) recorded as not received` : ""}. Total ${tk(willPay)}.`)) return;
    setBusy(true);
    try {
      // a stable id per line, so a retried click never adds stock twice
      const key = "inv-confirm:" + inv.id;
      const saved = JSON.parse(sessionStorage.getItem(key) || "null") as Record<string, string> | null;
      const ids = saved ?? Object.fromEntries(inv.lines.map((l) => [l.offerId, crypto.randomUUID()]));
      sessionStorage.setItem(key, JSON.stringify(ids));
      const r = await fetch("/api/admin/buying/invoices/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          listId: inv.listId,
          vendorId: inv.vendorId,
          lines: inv.lines.filter((l) => l.outstanding > 0).map((l) => ({ offerId: l.offerId, received: Number(arrived[l.offerId] || 0), requestId: ids[l.offerId] })),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Could not confirm");
      sessionStorage.removeItem(key);
      toast.success(`${inv.vendorName}: confirmed, stock updated`);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not confirm");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className={`rounded-xl border border-gray-200 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none ${pageBreak ? "print:break-after-page" : ""} ${hiddenInPrint ? "print:hidden" : ""}`}
    >
      {/* printed invoice header (only on paper): supplier | logo | date */}
      <div className={`hidden px-2 pb-2 ${paper === "a4" ? "print:block" : ""}`}>
        <div className="grid grid-cols-3 items-center gap-3 border-b-2 border-gray-800 pb-2 text-gray-900">
          <div className="min-w-0 text-xs leading-snug">
            <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">Supplier</p>
            <p className="text-sm font-bold">{inv.vendor?.name ?? inv.vendorName}</p>
            {inv.vendor?.shopName && inv.vendor.shopName !== (inv.vendor?.name ?? inv.vendorName) && <p>{inv.vendor.shopName}</p>}
            {inv.vendor?.phone && <p>{inv.vendor.phone}</p>}
            {inv.vendor?.address && <p className="text-gray-700">{inv.vendor.address}</p>}
          </div>
          <div className="flex flex-col items-center text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/Logo.png" alt="" className="h-9 w-auto [filter:grayscale(1)_contrast(1.4)]" />
            <p className="text-base font-bold leading-tight">Medixo</p>
            <p className="text-[10px] text-gray-600">Supplier invoice</p>
          </div>
          <div className="text-right text-xs leading-snug text-gray-700">
            <p>
              <b>Date:</b> {new Date(inv.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
            <p>
              <b>Buying list:</b> {inv.listNo}
            </p>
            <p>
              <b>Status:</b> {pending ? "Pending (goods not checked)" : "Confirmed"}
            </p>
          </div>
        </div>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 px-4 py-3 print:hidden">
        <div>
          <p className="text-base font-semibold text-gray-800">{inv.vendorName}</p>
          <p className="text-xs text-gray-500">
            {new Date(inv.date).toLocaleString()} ·{" "}
            <Link href={`/dashboard/admin/procurement/${inv.listId}`} className="text-[#156A98] hover:underline">
              {inv.listNo.slice(0, 24)}
            </Link>
          </p>
        </div>
        <span className="flex items-center gap-2">
          <button onClick={onPrint} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1 text-xs text-gray-700 hover:bg-gray-50" title="Print this invoice">
            <Printer size={13} /> Print
          </button>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${pending ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>
            {pending ? `Pending · ${inv.outstandingBoxes} box(es) to check` : "Confirmed"}
          </span>
        </span>
      </header>
      {paper !== "a4" && <ThermalInvoice inv={inv} width={ROLL_WIDTH[paper]} />}
      <ResponsiveTable className={`w-full text-sm ${paper === "a4" ? "" : "print:hidden"}`}>
        <thead className="text-left text-xs uppercase tracking-wide text-gray-500 print:border-b print:border-gray-400 print:text-gray-800">
          <tr>
            <th className="w-10 px-4 py-2">SL</th>
            <th className="px-2 py-2">Product</th>
            <th className="w-16 px-2 py-2 text-right">Qty</th>
            <th className="w-20 px-2 py-2 text-right">% off MRP</th>
            <th className="w-32 px-4 py-2 text-right">Cost</th>
            {pending && <th className="w-28 px-2 py-2 text-right print:hidden">Arrived</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-700">
          {inv.lines.map((l) => (
            <tr key={l.offerId}>
              <td className="px-4 py-2 text-gray-400">{l.sl}</td>
              <td className="px-2 py-2">
                <p className="font-medium text-gray-800">
                  {l.product}
                  {l.extra && <span className="ml-1.5 rounded bg-teal-50 px-1.5 text-[10px] font-medium text-teal-700">extra (forecast)</span>}
                </p>
                <p className="text-xs text-gray-500">
                  {l.company ?? ""}
                  {l.received > 0 && pending ? ` · ${l.received} already received` : ""}
                  {l.short > 0 ? ` · ${l.short} did not come` : ""}
                </p>
              </td>
              <td className="px-2 py-2 text-right">{l.quantity}</td>
              <td className="px-2 py-2 text-right">{l.percentOffMrp == null ? "—" : l.percentOffMrp.toFixed(2) + "%"}</td>
              <td className="px-4 py-2 text-right">
                <b className="text-gray-800">{tk(l.amount)}</b>
                <span className="block text-xs text-gray-400">@ {tk(l.rate)}</span>
              </td>
              {pending && (
                <td className="px-2 py-2 text-right print:hidden">
                  {l.outstanding > 0 ? (
                    <input
                      type="number"
                      min={0}
                      max={l.outstanding}
                      value={arrived[l.offerId] ?? ""}
                      onChange={(e) => setArrived((a) => ({ ...a, [l.offerId]: e.target.value }))}
                      className={`w-20 rounded-lg border px-2 py-1 text-right text-sm ${Number(arrived[l.offerId]) < l.outstanding ? "border-amber-400 bg-amber-50" : "border-gray-300"}`}
                      aria-label={`Arrived: ${l.product}`}
                    />
                  ) : (
                    <CheckCircle size={16} className="ml-auto text-green-600" />
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-gray-200">
            <td colSpan={4} className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-gray-500">
              Subtotal
            </td>
            <td className="px-4 py-2.5 text-right text-base font-bold text-gray-900">{tk(inv.subtotal)}</td>
            {pending && <td className="print:hidden" />}
          </tr>
        </tfoot>
      </ResponsiveTable>
      {pending && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-4 py-3 print:hidden">
          <p className="text-xs text-gray-600">
            Write how many boxes actually arrived. On confirm: stock + {tk(willPay)} to {inv.vendorName}&apos;s dues
            {shortNow > 0 && <b className="text-amber-700"> · {shortNow} box(es) recorded as not received (bought again next list)</b>}.
          </p>
          <button onClick={confirm} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm disabled:opacity-50">
            <CheckCircle size={16} /> {busy ? "Confirming…" : "Goods checked: confirm"}
          </button>
        </footer>
      )}
    </section>
  );
}

/** Narrow receipt for a thermal roll printer: one column, pure black (thermal heads cannot print grey). */
function ThermalInvoice({ inv, width }: { inv: Invoice; width: string }) {
  const name = inv.vendor?.name ?? inv.vendorName;
  const boxes = inv.lines.reduce((n, l) => n + l.quantity, 0);
  const rule = "my-1 border-t border-dashed border-black";
  const narrow = width === "48mm";
  // no ৳ sign inside the narrow table, to save width (the subtotal keeps it)
  const money = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    // Kept off-screen (not display:none) so its height can be measured to size the roll page.
    <div
      data-thermal={inv.id}
      className="pointer-events-none fixed -left-[9999px] top-0 font-sans leading-snug text-black print:pointer-events-auto print:static print:mx-auto"
      style={{ width, fontSize: width === "48mm" ? "9px" : "10.5px" }}
      aria-hidden
    >
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/Logo.png" alt="" className="mx-auto h-8 w-auto [filter:grayscale(1)_contrast(1.6)]" />
        <p className="text-sm font-bold">Medixo</p>
        <p>Supplier invoice</p>
      </div>
      <div className={rule} />
      {/* supplier on the left, date details on the right, side by side */}
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0 break-words">
          <p className="font-bold">{name}</p>
          {inv.vendor?.shopName && inv.vendor.shopName !== name && <p>{inv.vendor.shopName}</p>}
          {inv.vendor?.phone && <p>{inv.vendor.phone}</p>}
          {inv.vendor?.address && <p>{inv.vendor.address}</p>}
        </div>
        <div className="min-w-0 text-right">
          <p>{new Date(inv.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
          <p className="break-all">{inv.listNo}</p>
          <p>{inv.status === "PENDING" ? "Pending" : "Confirmed"}</p>
        </div>
      </div>
      <div className={rule} />
      {/* one row per product, like the A4 invoice */}
      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col style={{ width: narrow ? "10%" : "9%" }} />
          <col />
          <col style={{ width: narrow ? "17%" : "15%" }} />
          <col style={{ width: narrow ? "25%" : "23%" }} />
        </colgroup>
        <thead>
          <tr className="border-b border-black text-left font-bold">
            <th className="py-0.5 pr-1">Qty</th>
            <th className="py-0.5 pr-0.5">Product</th>
            <th className="py-0.5 pr-0.5 text-right">%Off</th>
            <th className="py-0.5 text-right">Cost</th>
          </tr>
        </thead>
        <tbody>
          {inv.lines.map((l) => (
            <tr key={l.offerId} className="border-b border-dotted border-black align-top">
              <td className="py-0.5 pr-1 font-bold">{l.quantity}</td>
              <td className="py-0.5 pr-0.5 break-words">
                <span className="font-bold">{l.product}</span>
                {l.extra ? " (extra)" : ""}
                {l.short > 0 && <span className="block">{l.short} did not come</span>}
              </td>
              <td className="py-0.5 pr-0.5 text-right">{l.percentOffMrp != null ? l.percentOffMrp.toFixed(2) + "%" : "-"}</td>
              <td className="py-0.5 text-right">
                <span className="font-bold">{money(l.amount)}</span>
                <span className="block">@{money(l.rate)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-between">
        <span>Items: {inv.lines.length}</span>
        <span>Boxes: {boxes}</span>
      </div>
      <div className="flex justify-between text-sm font-bold">
        <span>SUBTOTAL</span>
        <span>{tk(inv.subtotal)}</span>
      </div>
      <div className={rule} />
      <p className="pb-2 text-center">Thank you</p>
    </div>
  );
}

export default function SupplierInvoicesPage() {
  const [rows, setRows] = useState<Invoice[] | null>(null);
  const [status, setStatus] = useState<"pending" | "confirmed" | "all">("pending");
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<string | null>(null); // print just this invoice
  const [paper, setPaperState] = useState<Paper>("a4");
  useEffect(() => {
    try {
      const v = localStorage.getItem("supplier-invoice-paper");
      if (v === "a4" || v === "80" || v === "58") setPaperState(v);
    } catch {}
  }, []);
  const setPaper = (v: Paper) => {
    setPaperState(v);
    try {
      localStorage.setItem("supplier-invoice-paper", v);
    } catch {}
  };
  useEffect(() => {
    const done = () => setOnly(null);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, []);
  const [rollMm, setRollMm] = useState(200); // page height for a thermal roll, measured before printing
  const printNow = (id: string | null) => {
    setOnly(id);
    setTimeout(() => {
      if (paper !== "a4") {
        // tallest receipt being printed, in mm (96 px = 25.4 mm), plus a little feed before the cut
        let px = 0;
        document.querySelectorAll<HTMLElement>("[data-thermal]").forEach((el) => {
          if (!id || el.dataset.thermal === id) px = Math.max(px, el.offsetHeight);
        });
        setRollMm(Math.ceil((px * 25.4) / 96) + 6);
      }
      setTimeout(() => window.print(), 60);
    }, 30);
  };
  const printOne = (id: string) => printNow(id);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/buying/invoices?status=${status}`, { cache: "no-store" });
    setRows(r.ok ? await r.json() : []);
  }, [status]);
  useEffect(() => {
    setRows(null);
    void load();
  }, [load]);

  const shown = useMemo(() => (rows ?? []).filter((i) => !q.trim() || i.vendorName.toLowerCase().includes(q.trim().toLowerCase())), [rows, q]);
  const total = shown.reduce((s, i) => s + paisa(i.subtotal), 0) / 100;

  return (
    <div className="space-y-5 xl:p-6 print:space-y-0 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link href="/dashboard/admin/buying" className="mb-1 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
            <ArrowLeft size={16} /> Buying
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-800">
            <FileText className="text-[#0F9D8F]" /> Supplier invoices
          </h1>
          <p className="text-sm text-gray-500">Pending until the goods are checked. Confirming adds them to stock at the invoice rate.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={paper}
            onChange={(e) => setPaper(e.target.value as Paper)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700"
            title="Paper the printer uses"
          >
            {PAPERS.map((p) => (
              <option key={p.v} value={p.v}>
                {p.label}
              </option>
            ))}
          </select>
          <button onClick={() => printNow(null)} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50" title="Each invoice on its own page / cut">
            <Printer size={16} /> Print all shown
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="flex rounded-lg bg-gray-100 p-0.5 text-sm">
          {(["pending", "confirmed", "all"] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`rounded-md px-4 py-1.5 capitalize ${status === s ? "bg-white font-medium text-[#0F9D8F] shadow-sm" : "text-gray-600"}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplier" className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-800" />
        </div>
        {rows && (
          <span className="text-sm text-gray-600">
            {shown.length} invoice(s) · <b>{tk(total)}</b>
          </span>
        )}
      </div>

      {!rows && <p className="py-10 text-center text-sm text-gray-500 print:hidden">Loading…</p>}
      {rows && !shown.length && (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
          {status === "pending" ? "No pending invoices: every supplier's goods are checked." : "No invoices."}
        </div>
      )}
      <style>{paper === "a4" ? "@media print{@page{size:A4;margin:10mm}}" : `@media print{@page{size:${paper}mm ${rollMm}mm;margin:0}}`}</style>
      <div className="space-y-4 print:space-y-0">
        {shown.map((inv, i) => (
          <InvoiceCard
            key={inv.id + inv.status + inv.outstandingBoxes}
            inv={inv}
            reload={load}
            onPrint={() => printOne(inv.id)}
            hiddenInPrint={!!only && only !== inv.id}
            pageBreak={!only && i < shown.length - 1}
            paper={paper}
          />
        ))}
      </div>
    </div>
  );
}
