"use client";
// The ONE supplier link: /supplier. Shows whatever buying list Medixo has open right now.
//   Requirement  : MRP, our rate (the most we pay) and how many boxes we need
//   Your offer   : how many you can give and your rate. Cheapest rate gets the boxes first.
//   Forecast     : boxes you can give ON TOP of what we need (Medixo accepts or not)
//   Your invoices: after the list closes, one invoice per list (pending until Medixo checks the goods)
// Built to fit the screen without scrolling sideways: one row per product on a computer,
// one card per product on a phone.
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Clock, FileText, LogOut, Search, Trophy, X } from "lucide-react";
import SupplierStatement from "@/components/SupplierStatement";
import { useLive } from "@/lib/live";

type Forecast = { quantity: number; rate: number; status: "PENDING" | "ACCEPTED" | "REJECTED"; acceptedQuantity: number };
type Item = {
  id: string;
  snapshotName: string;
  snapshotSku: string;
  unit: string;
  requiredQuantity: number;
  maxRate: number;
  mrp: number | null;
  lowestRate: number | null;
  offers: number;
  covered: number;
  company: string | null;
  mine: { quantity: number; rate: number; allocated: number } | null;
  forecast: Forecast | null;
};
type Board = { open: true; vendorName: string; items: Item[]; expiresAt: string } | { open: false; vendorName: string };
type InvoiceLine = { sl: number; offerId: string; product: string; company: string | null; unit: string; extra: boolean; quantity: number; received: number; short: number; percentOffMrp: number | null; rate: number; amount: number };
type Invoice = { id: string; listNo: string; date: string; status: "PENDING" | "CONFIRMED"; lines: InvoiceLine[]; subtotal: number; shortBoxes: number };
type Show = "all" | "mine" | "need";

const base = "/api/supplier/live";
const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
// 16px text on phones so the browser does not zoom in when typing
const box =
  "h-8 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-1.5 text-base text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 lg:h-9 lg:px-2 lg:text-sm";
const primary =
  "rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm hover:opacity-90 disabled:opacity-50";
const tk = (n: number) => "৳" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const paisa = (n: number) => Math.round(n * 100);
/** % below MRP: (MRP − rate) ÷ MRP × 100 */
function off(mrp: number | null, rate: number) {
  if (!mrp || mrp <= 0 || !(rate > 0)) return null;
  return Math.round(((paisa(mrp) - paisa(rate)) / paisa(mrp)) * 10000) / 100;
}
const pct = (p: number | null) => (p == null ? "" : p >= 0 ? `${p.toFixed(2)}% off MRP` : `${(-p).toFixed(2)}% above MRP`);

function timeLeft(ms: number) {
  if (ms <= 0) return "closing…";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m left` : `${m}m ${String(s % 60).padStart(2, "0")}s left`;
}

async function post(path: string, body: unknown) {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || "Could not save. Try again.");
  return d;
}

/** One product. Same pieces on a phone (stacked) and a computer (one row). */
function Row({ item, sl, refresh }: { item: Item; sl: number; refresh: () => Promise<void> }) {
  const mine = item.mine;
  const f = item.forecast;
  const [qty, setQty] = useState(mine ? String(mine.quantity) : "");
  const [rate, setRate] = useState(mine ? mine.rate.toFixed(2) : "");
  const [fQty, setFQty] = useState(f ? String(f.quantity) : "");
  const [fRate, setFRate] = useState(f ? f.rate.toFixed(2) : "");
  const [busy, setBusy] = useState<"" | "offer" | "forecast">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sending = useRef(false);
  // keep the boxes in step when the saved offer changes (e.g. another tab)
  useEffect(() => {
    setQty(mine ? String(mine.quantity) : "");
    setRate(mine ? mine.rate.toFixed(2) : "");
  }, [mine?.quantity, mine?.rate]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setFQty(f ? String(f.quantity) : "");
    setFRate(f ? f.rate.toFixed(2) : "");
  }, [f?.quantity, f?.rate]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendOffer(quantity: number, r: string) {
    if (sending.current) return;
    sending.current = true;
    setBusy("offer");
    setMsg(null);
    const storageKey = "offer:live:" + item.id;
    try {
      // the same requestId for a retried identical offer, so it is never booked twice
      const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      const requestId = previous?.quantity === quantity && previous.rate === r ? previous.requestId : crypto.randomUUID();
      const body = { itemId: item.id, rate: r, quantity, requestId };
      sessionStorage.setItem(storageKey, JSON.stringify(body));
      const res = await post("/offer", body);
      sessionStorage.removeItem(storageKey);
      setMsg(quantity === 0 ? { ok: true, text: "Offer taken back." } : { ok: true, text: `Saved. You get ${res.allocated} ${item.unit} right now.` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Connection failed. Send again." });
    } finally {
      await refresh();
      sending.current = false;
      setBusy("");
    }
  }
  async function sendForecast(quantity: number) {
    setBusy("forecast");
    setMsg(null);
    try {
      await post("/forecast", { itemId: item.id, quantity, rate: quantity ? Number(fRate).toFixed(2) : undefined });
      setMsg({ ok: true, text: quantity ? "Forecast sent. Medixo will accept or not." : "Forecast taken back." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Connection failed." });
    } finally {
      await refresh();
      setBusy("");
    }
  }

  const winning = mine && mine.allocated > 0;
  const lowestIsMine = mine && item.lowestRate != null && paisa(mine.rate) === paisa(item.lowestRate);
  const myOff = off(item.mrp, Number(rate));
  const fOff = off(item.mrp, Number(fRate));
  const decided = f && f.status !== "PENDING";

  // One row. Phone/tablet: [SL | product | requirement | your offer] fills the screen exactly;
  // Forecast sits to the right and is reached by swiping (the whole list scrolls together).
  // Computer (lg): everything visible, no scrolling.
  return (
    <li className={`grid grid-cols-[100cqw_14rem] lg:grid-cols-[minmax(0,1fr)_18rem] ${winning ? "bg-green-50/50" : "bg-white"}`}>
      {/* main part */}
      <div className="min-w-0 px-2 py-2 sm:px-3 lg:px-4 lg:py-3">
        <div className="grid grid-cols-[1.1rem_minmax(0,1fr)_5.4rem_5.6rem] items-start gap-1.5 sm:grid-cols-[1.5rem_minmax(0,1fr)_7rem_9rem] sm:gap-3 lg:grid-cols-[2rem_minmax(0,1fr)_10rem_17rem] lg:gap-4">
          <span className="pt-0.5 text-[10px] font-medium text-slate-400 sm:text-[11px]">{sl}</span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold leading-tight text-slate-900 sm:text-sm lg:text-[15px]">{item.snapshotName}</p>
            <p className="mt-0.5 truncate text-[10px] text-slate-500 sm:text-[11px] lg:text-xs">{item.company || "—"}</p>
          </div>
          {/* Requirement */}
          <div className="rounded-md bg-slate-50 px-1.5 py-1 text-[10px] leading-[1.35] text-slate-500 sm:text-[11px] lg:px-2 lg:text-xs">
            <p className="flex justify-between gap-1">
              <span>MRP</span>
              <b className="text-slate-800">{item.mrp ? tk(item.mrp) : "—"}</b>
            </p>
            <p className="flex justify-between gap-1">
              <span>Rate</span>
              <b className="text-slate-800">{tk(item.maxRate)}</b>
            </p>
            <p className="flex justify-between gap-1 border-t border-slate-200">
              <span>Need</span>
              <b className="text-teal-800">{item.requiredQuantity}</b>
            </p>
          </div>
          {/* Your offer */}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void sendOffer(Number(qty), Number(rate).toFixed(2));
            }}
            className="grid grid-cols-1 gap-1 lg:grid-cols-[4.5rem_minmax(0,1fr)_auto_auto] lg:gap-1.5"
          >
            <input className={box} type="number" inputMode="numeric" min={1} max={item.requiredQuantity} step={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" aria-label="Your quantity" required />
            <input className={box} type="number" inputMode="decimal" min={0.01} max={item.maxRate} step={0.01} value={rate} onChange={(e) => setRate(e.target.value)} placeholder="৳ Rate" aria-label="Your rate" required />
            <div className="flex gap-1 lg:contents">
              <button disabled={!!busy} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-2 text-xs font-medium text-white disabled:opacity-50 lg:h-9 lg:flex-none lg:px-3" aria-label={mine ? "Update offer" : "Send offer"}>
                {busy === "offer" ? "…" : <Check size={15} />}
                {/* with the take-back button next to it there is room for the tick only */}
                <span className={mine ? "hidden" : "lg:hidden"}>Offer</span>
              </button>
              {mine && (
                <button type="button" disabled={!!busy} onClick={() => confirm("Take this offer back?") && sendOffer(0, "0")} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-500 lg:h-9 lg:w-9" aria-label="Take offer back" title="Take offer back">
                  <X size={14} />
                </button>
              )}
            </div>
          </form>
        </div>
        {/* status line under the row */}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-[1.4rem] text-[10px] text-slate-500 sm:pl-[2.2rem] sm:text-[11px] lg:pl-[3rem]">
          {myOff != null && <span className={myOff >= 0 ? "text-slate-600" : "text-red-600"}>{pct(myOff)}</span>}
          <span>
            Lowest <b className={lowestIsMine ? "text-green-700" : "text-amber-700"}>{item.lowestRate != null ? tk(item.lowestRate) : "none yet"}</b>
          </span>
          {mine && (
            <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-px font-medium ${winning ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
              {winning && <Trophy size={10} />}
              {winning ? `You get ${mine.allocated}/${mine.quantity}` : "Lower your rate to win"}
            </span>
          )}
          {f && !decided && <span className="text-amber-700">Forecast sent →</span>}
          {f?.status === "ACCEPTED" && <span className="text-green-700">Forecast: {f.acceptedQuantity} accepted</span>}
          {msg && <span className={msg.ok ? "text-green-700" : "text-red-600"}>{msg.text}</span>}
        </div>
      </div>

      {/* Forecast (swipe right on a phone) */}
      <div className="border-l border-dashed border-slate-200 bg-slate-50/60 px-2 py-2 lg:px-3 lg:py-3">
        {decided ? (
          <p className={`rounded-lg px-2 py-1.5 text-[11px] ${f!.status === "ACCEPTED" ? "bg-green-50 text-green-800" : "bg-slate-100 text-slate-600"}`}>
            {f!.quantity} × {tk(f!.rate)}
            <br />
            <b>{f!.status === "ACCEPTED" ? `Accepted ${f!.acceptedQuantity} (on your invoice)` : "Not needed this time"}</b>
          </p>
        ) : (
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void sendForecast(Number(fQty));
            }}
            className="grid grid-cols-[4rem_minmax(0,1fr)] gap-1 lg:grid-cols-[4.5rem_minmax(0,1fr)] lg:gap-1.5"
          >
            <input className={box} type="number" inputMode="numeric" min={1} step={1} value={fQty} onChange={(e) => setFQty(e.target.value)} placeholder="Extra" aria-label="Extra quantity" required />
            <input className={box} type="number" inputMode="decimal" min={0.01} step={0.01} value={fRate} onChange={(e) => setFRate(e.target.value)} placeholder="৳ Rate" aria-label="Rate for extra boxes" required />
            <button disabled={!!busy} className="col-span-2 flex h-8 items-center justify-center rounded-lg border border-teal-600 px-2.5 text-xs font-medium text-teal-800 disabled:opacity-50" aria-label="Send forecast">
              {busy === "forecast" ? "…" : f ? "Update forecast" : "Send forecast"}
            </button>
            {f && (
              <button type="button" onClick={() => confirm("Take the forecast back?") && sendForecast(0)} className="col-span-2 text-[11px] text-slate-500 underline" aria-label="Take forecast back">
                Take back
              </button>
            )}
          </form>
        )}
        {!decided && <p className="mt-1 text-[10px] text-slate-500 lg:text-[11px]">{f ? <span className="text-amber-700">Waiting for Medixo · </span> : null}{fOff != null ? pct(fOff) : "Boxes on top of what we need"}</p>}
      </div>
    </li>
  );
}

/** One invoice: SL, product, qty, % off MRP, cost; subtotal at the bottom. */
function InvoiceCard({ inv, open }: { inv: Invoice; open: boolean }) {
  return (
    <details open={open} className="rounded-xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer select-none flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <FileText size={15} className="text-teal-700" /> {new Date(inv.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          <span className="text-xs font-normal text-slate-500">{inv.listNo.slice(0, 22)}</span>
        </span>
        <span className="flex items-center gap-2">
          <b className="text-sm text-slate-900">{tk(inv.subtotal)}</b>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${inv.status === "PENDING" ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>
            {inv.status === "PENDING" ? "Pending: goods not checked yet" : "Confirmed"}
          </span>
        </span>
      </summary>
      <table className="w-full table-fixed border-t border-slate-100 text-[12px] sm:text-sm">
        <thead className="text-left text-[10px] uppercase tracking-wide text-slate-400 sm:text-xs">
          <tr>
            <th className="w-8 px-2 py-1.5 sm:px-3">SL</th>
            <th className="px-1 py-1.5">Product</th>
            <th className="w-12 px-1 py-1.5 text-right">Qty</th>
            <th className="w-16 px-1 py-1.5 text-right">% off</th>
            <th className="w-24 px-2 py-1.5 text-right sm:w-28 sm:px-3">Cost</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {inv.lines.map((l) => (
            <tr key={l.offerId}>
              <td className="px-2 py-1.5 text-slate-400 sm:px-3">{l.sl}</td>
              <td className="px-1 py-1.5">
                <p className="truncate font-medium text-slate-800" title={l.product}>
                  {l.product}
                  {l.extra && <span className="ml-1 rounded bg-teal-50 px-1 text-[10px] text-teal-700">extra</span>}
                </p>
                {l.short > 0 && <p className="text-[10px] text-red-600">{l.short} not received</p>}
              </td>
              <td className="px-1 py-1.5 text-right">{l.quantity}</td>
              <td className="px-1 py-1.5 text-right">{l.percentOffMrp == null ? "—" : l.percentOffMrp.toFixed(2) + "%"}</td>
              <td className="px-2 py-1.5 text-right sm:px-3">
                <b className="text-slate-800">{tk(l.amount)}</b>
                <span className="block text-[10px] text-slate-400">@ {tk(l.rate)}</span>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-slate-200">
            <td colSpan={4} className="px-2 py-2 text-right text-xs font-semibold uppercase text-slate-500 sm:px-3">Subtotal</td>
            <td className="px-2 py-2 text-right text-sm font-bold text-slate-900 sm:px-3">{tk(inv.subtotal)}</td>
          </tr>
        </tfoot>
      </table>
    </details>
  );
}

export default function SupplierPage() {
  const [board, setBoard] = useState<Board | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(base, { cache: "no-store" });
      if (res.status === 401) {
        setState("login");
        setBoard(null);
        return;
      }
      if (!res.ok) throw new Error("Could not refresh the list.");
      setBoard(await res.json());
      setState("ready");
      const inv = await fetch(base + "/invoices", { cache: "no-store" });
      if (inv.ok) setInvoices(await inv.json());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Connection failed");
    }
  }, []);

  // Live updates (Cloudflare): another supplier's offer, list opened/closed, forecast answered → reload
  const soon = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useLive(state === "ready" ? base + "/realtime-ticket" : null, (event) => {
    if (event !== "buying" && event !== "connected") return;
    clearTimeout(soon.current);
    soon.current = setTimeout(() => void refresh(), 300 + Math.random() * 700);
  });
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, live ? 30000 : 5000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      clearInterval(clock);
    };
  }, [refresh, live]);
  // the end time passed: reload once so the page shows "closed"
  const endsAt = board?.open ? new Date(board.expiresAt).getTime() : 0;
  useEffect(() => {
    if (!endsAt) return;
    const t = setTimeout(() => void refresh(), Math.max(0, endsAt - Date.now()) + 1500);
    return () => clearTimeout(t);
  }, [endsAt, refresh]);

  async function auth(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(base + (sent ? "/verify" : "/send"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.message || "Verification failed.");
      if (sent) {
        setCode("");
        setSent(false);
        await refresh();
      } else {
        setSent(true);
        setMessage(result.message);
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Connection failed");
    } finally {
      setBusy(false);
    }
  }

  const items = useMemo(() => (board?.open ? board.items : []), [board]);
  const companies = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((i) => counts.set(i.company || "Other", (counts.get(i.company || "Other") || 0) + 1));
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => (show === "mine" ? !!i.mine || !!i.forecast : show === "need" ? i.covered < i.requiredQuantity : true))
      .filter((i) => !company || (i.company || "Other") === company)
      .filter((i) => !q || i.snapshotName.toLowerCase().includes(q) || i.snapshotSku.toLowerCase().includes(q))
      .sort((a, b) => (a.company || "").localeCompare(b.company || "") || a.snapshotName.localeCompare(b.snapshotName));
  }, [items, search, company, show]);
  const mineCount = items.filter((i) => i.mine || i.forecast).length;
  const winningBoxes = items.reduce((s, i) => s + (i.mine?.allocated ?? 0), 0);
  const winningValue = items.reduce((s, i) => s + paisa(i.mine?.rate ?? 0) * (i.mine?.allocated ?? 0), 0) / 100;
  const pending = invoices.filter((i) => i.status === "PENDING").length;

  return (
    <main className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/Logo.png" alt="Medixo" className="h-8 w-auto shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-teal-900">{board ? board.vendorName : "Medixo supplier"}</p>
              {board?.open && (
                <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <Clock size={11} /> {timeLeft(new Date(board.expiresAt).getTime() - now)} · closes {new Date(board.expiresAt).toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
          {state === "ready" && (
            <button
              className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
              onClick={async () => {
                await fetch(base + "/logout", { method: "POST" });
                await refresh();
              }}
            >
              <LogOut size={14} /> Sign out
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-3 px-3 py-3 sm:px-6">
        {state === "loading" && (
          <div className="flex h-48 items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-teal-600" />
          </div>
        )}

        {state === "login" && (
          <form onSubmit={auth} className="mx-auto mt-8 max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h1 className="text-lg font-bold">Supplier sign in</h1>
              <p className="text-sm text-slate-500">We will email you a 6-digit code. You stay signed in on this phone.</p>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Registered email
              <input className={field + " mt-1"} value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" disabled={sent} required />
            </label>
            {sent && (
              <label className="block text-sm font-medium text-slate-700">
                Email code
                <input className={field + " mt-1 tracking-widest"} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" inputMode="numeric" maxLength={6} required />
              </label>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button disabled={busy} className={primary}>
                {busy ? "Please wait…" : sent ? "Verify email" : "Send email code"}
              </button>
              {sent && (
                <button
                  type="button"
                  className="text-sm text-teal-800 underline"
                  onClick={() => {
                    setSent(false);
                    setCode("");
                    setMessage("");
                  }}
                >
                  Change email / resend
                </button>
              )}
            </div>
            {message && (
              <p role="status" className="text-sm text-slate-600">
                {message}
              </p>
            )}
          </form>
        )}

        {state === "ready" && board && !board.open && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <Clock className="mx-auto text-slate-400" size={36} />
            <h1 className="mt-3 text-lg font-bold text-slate-800">Buying is closed now</h1>
            <p className="mt-1 text-sm text-slate-500">Keep this link. When Medixo opens the next buying list it shows up here by itself.</p>
          </div>
        )}

        {state === "ready" && board?.open && (
          <>
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900 sm:text-sm">
              Write how many you can give and your rate (at most our rate). <b>The cheapest rate gets the boxes first</b>; the next cheapest gets what is left.
              Can give more than we need? Use <b>Forecast</b>. You can change everything until the time ends.
              {mineCount > 0 && (
                <span className="mt-1 block font-semibold">
                  You are winning {winningBoxes} box(es) worth {tk(winningValue)}.
                </span>
              )}
            </div>

            <div className="sticky top-[57px] z-10 -mx-3 space-y-2 border-b border-slate-200 bg-slate-50/95 px-3 py-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-white sm:px-3">
              <div className="grid grid-cols-[1fr_9rem] gap-2 sm:grid-cols-[1fr_16rem]">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input className={field + " pl-9 pr-8"} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product" aria-label="Search products" />
                  {search && (
                    <button className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400" onClick={() => setSearch("")} aria-label="Clear search">
                      <X size={14} />
                    </button>
                  )}
                </div>
                <select className={field} value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Filter by company">
                  <option value="">All companies</option>
                  {companies.map(([name, count]) => (
                    <option key={name} value={name}>
                      {name} ({count})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                  {(
                    [
                      ["all", `All (${items.length})`],
                      ["need", "Not covered"],
                      ["mine", `Mine (${mineCount})`],
                    ] as const
                  ).map(([value, label]) => (
                    <button key={value} onClick={() => setShow(value)} className={`rounded-md px-2.5 py-1 ${show === value ? "bg-white text-teal-800 shadow-sm" : "text-slate-500"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-500">{visible.length} shown</span>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">No products match these filters.</div>
            ) : (
              // @container: rows are exactly as wide as this box (100cqw); Forecast is to the right → swipe
              <div className="@container overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="snap-x snap-mandatory overflow-x-auto overscroll-x-contain lg:overflow-visible">
                  <div className="grid grid-cols-[100cqw_14rem] border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500 lg:grid-cols-[minmax(0,1fr)_18rem] lg:text-[11px]">
                    <div className="grid snap-start grid-cols-[1.1rem_minmax(0,1fr)_5.4rem_5.6rem] gap-1.5 px-2 py-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_7rem_9rem] sm:gap-3 sm:px-3 lg:grid-cols-[2rem_minmax(0,1fr)_10rem_17rem] lg:gap-4 lg:px-4">
                      <span>SL</span>
                      <span>Product</span>
                      <span>Requirement</span>
                      <span className="flex items-center justify-between">
                        Your offer <span className="font-normal normal-case text-teal-700 lg:hidden">swipe →</span>
                      </span>
                    </div>
                    <div className="snap-start border-l border-dashed border-slate-200 px-2 py-2 lg:px-3">Forecast (extra)</div>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {visible.map((item, i) => (
                      <Row key={item.id} item={item} sl={i + 1} refresh={refresh} />
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </>
        )}

        {state === "ready" && invoices.length > 0 && (
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 pt-2 text-sm font-bold text-slate-800">
              <FileText size={16} className="text-teal-700" /> Your invoices
              {pending > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{pending} pending</span>}
              <ChevronDown size={14} className="text-slate-400" />
            </h2>
            {invoices.slice(0, 10).map((inv, i) => (
              <InvoiceCard key={inv.id} inv={inv} open={i === 0} />
            ))}
          </section>
        )}

        {state === "ready" && <SupplierStatement url={base + "/account"} />}

        {state !== "login" && message && (
          <p role="status" className="text-sm text-slate-600">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
