"use client";
// The ONE supplier link: /supplier. Shows whatever buying list Medixo has open right now.
// Suppliers offer "N boxes at ৳R" (at most the max rate). The cheapest rate gets the boxes first.
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, LogOut, Search, Trophy, X } from "lucide-react";
import SupplierStatement from "@/components/SupplierStatement";
import { useLive } from "@/lib/live";

type Item = {
  id: string;
  snapshotName: string;
  snapshotSku: string;
  unit: string;
  requiredQuantity: number;
  maxRate: number;
  lowestRate: number | null;
  offers: number;
  covered: number;
  company: string | null;
  mine: { quantity: number; rate: number; allocated: number } | null;
};
type Board = { open: true; vendorName: string; items: Item[]; expiresAt: string } | { open: false; vendorName: string };
type Show = "all" | "mine" | "need";

const base = "/api/supplier/live";
const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
const compact =
  "h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
const primary =
  "rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm hover:opacity-90 disabled:opacity-50";
const tk = (n: number) => "৳" + n.toFixed(2);

function timeLeft(ms: number) {
  if (ms <= 0) return "closing…";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m left` : `${m}m ${String(s % 60).padStart(2, "0")}s left`;
}

/** One product: need, max rate, lowest offer so far, and this supplier's own offer (change or take back). */
function OfferRow({ item, refresh }: { item: Item; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const sending = useRef(false);
  const mine = item.mine;

  async function post(quantity: number, rate: string) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setMessage(null);
    const storageKey = "offer:live:" + item.id;
    try {
      // Same requestId for a retried identical offer, so it is never booked twice
      const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      const requestId = previous?.quantity === quantity && previous.rate === rate ? previous.requestId : crypto.randomUUID();
      const body = { itemId: item.id, rate, quantity, requestId };
      sessionStorage.setItem(storageKey, JSON.stringify(body));
      const response = await fetch(base + "/offer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Offer failed.");
      sessionStorage.removeItem(storageKey);
      setMessage(
        quantity === 0
          ? { ok: true, text: "Offer taken back." }
          : { ok: true, text: `Saved: ${quantity} × ৳${rate}. You get ${result.allocated} ${item.unit} right now.` },
      );
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Connection failed. Send the same offer again." });
    } finally {
      await refresh();
      sending.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void post(Number(data.get("quantity")), Number(data.get("rate")).toFixed(2));
  }

  const winning = mine && mine.allocated > 0;
  const lowestIsMine = mine && item.lowestRate != null && Math.round(mine.rate * 100) === Math.round(item.lowestRate * 100);
  return (
    <li className={`px-3 py-2.5 sm:px-4 ${winning ? "bg-green-50/60" : "bg-white"}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[13px] font-semibold leading-tight text-slate-900 sm:text-sm" title={item.snapshotName}>
            {item.snapshotName}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 sm:text-xs">
            {item.company && <span className="max-w-[12rem] truncate">{item.company}</span>}
            <span>
              Need <b className="text-teal-800">{item.requiredQuantity}</b> {item.unit}
            </span>
            <span>
              Max <b className="text-slate-700">{tk(item.maxRate)}</b>
            </span>
            <span>
              Lowest now{" "}
              <b className={lowestIsMine ? "text-green-700" : "text-amber-700"}>{item.lowestRate != null ? tk(item.lowestRate) : "no offer yet"}</b>
            </span>
            <span>
              Covered {item.covered}/{item.requiredQuantity}
            </span>
          </p>
          {mine && (
            <p className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${winning ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
              {winning ? <Trophy size={11} /> : null}
              Your offer {mine.quantity} × {tk(mine.rate)} →{" "}
              {winning ? `you get ${mine.allocated} ${item.unit}` : "cheaper offers took it: lower your rate to win"}
            </p>
          )}
        </div>
        <form onSubmit={submit} className="flex shrink-0 items-center gap-1.5 sm:gap-2" key={mine ? `${mine.quantity}-${mine.rate}` : "new"}>
          <input
            className={compact + " w-16 sm:w-20"}
            name="quantity"
            type="number"
            inputMode="numeric"
            min="1"
            max={item.requiredQuantity}
            step="1"
            defaultValue={mine?.quantity}
            placeholder="Qty"
            aria-label={`Quantity in ${item.unit}`}
            required
          />
          <input
            className={compact + " w-[5.5rem] sm:w-28"}
            name="rate"
            type="number"
            inputMode="decimal"
            min="0.01"
            max={item.maxRate}
            step="0.01"
            defaultValue={mine?.rate.toFixed(2)}
            placeholder="৳ Rate"
            aria-label="Your rate in taka"
            required
          />
          <button
            disabled={busy}
            className="flex h-9 items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-3 text-sm font-medium text-white shadow-sm hover:opacity-90 disabled:opacity-50"
            aria-label={mine ? "Update offer" : "Send offer"}
          >
            {busy ? "…" : <Check size={16} />}
            <span className="hidden sm:inline">{mine ? "Update" : "Offer"}</span>
          </button>
          {mine && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm("Take this offer back?") && post(0, "0")}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-500 hover:bg-slate-50"
              aria-label="Take offer back"
              title="Take offer back"
            >
              <X size={16} />
            </button>
          )}
        </form>
      </div>
      {message && (
        <p role="status" className={`mt-1 break-words text-xs ${message.ok ? "text-green-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </li>
  );
}

export default function SupplierPage() {
  const [board, setBoard] = useState<Board | null>(null);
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
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Connection failed");
    }
  }, []);

  // Live updates (Cloudflare): another supplier's offer, list opened/closed → reload at once.
  const soon = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useLive(state === "ready" ? base + "/realtime-ticket" : null, (event) => {
    if (event !== "buying" && event !== "connected") return;
    clearTimeout(soon.current);
    soon.current = setTimeout(() => void refresh(), 300 + Math.random() * 700); // not every phone at the same millisecond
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
      .filter((i) => (show === "mine" ? !!i.mine : show === "need" ? i.covered < i.requiredQuantity : true))
      .filter((i) => !company || (i.company || "Other") === company)
      .filter((i) => !q || i.snapshotName.toLowerCase().includes(q) || i.snapshotSku.toLowerCase().includes(q))
      .sort((a, b) => (a.company || "").localeCompare(b.company || "") || a.snapshotName.localeCompare(b.snapshotName));
  }, [items, search, company, show]);
  const mineCount = items.filter((i) => i.mine).length;
  const winningBoxes = items.reduce((s, i) => s + (i.mine?.allocated ?? 0), 0);
  const winningValue = items.reduce((s, i) => s + Math.round((i.mine?.rate ?? 0) * 100) * (i.mine?.allocated ?? 0), 0) / 100;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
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

      <div className="mx-auto max-w-6xl space-y-3 px-3 py-3 sm:px-6">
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
                <input
                  className={field + " mt-1 tracking-widest"}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  required
                />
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
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <Clock className="mx-auto text-slate-400" size={36} />
              <h1 className="mt-3 text-lg font-bold text-slate-800">Buying is closed now</h1>
              <p className="mt-1 text-sm text-slate-500">
                Keep this link. When Medixo opens the next buying list it shows up here by itself.
              </p>
            </div>
            <SupplierStatement url={base + "/account"} />
          </>
        )}

        {state === "ready" && board?.open && (
          <>
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900 sm:text-sm">
              Offer how many you can give and your rate (at most the max). <b>The cheapest rate gets the boxes first</b>; the next cheapest gets
              what is left. You can change or take back your offer until the time ends.
              {mineCount > 0 && (
                <span className="mt-1 block font-semibold">
                  You are winning {winningBoxes} box(es) worth {tk(winningValue)} on {mineCount} offer(s).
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
                      ["mine", `My offers (${mineCount})`],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      onClick={() => setShow(value)}
                      className={`rounded-md px-2.5 py-1 ${show === value ? "bg-white text-teal-800 shadow-sm" : "text-slate-500"}`}
                    >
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
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {visible.map((item) => (
                  <OfferRow key={item.id} item={item} refresh={refresh} />
                ))}
              </ul>
            )}
            <SupplierStatement url={base + "/account"} />
          </>
        )}
        {state !== "login" && message && (
          <p role="status" className="text-sm text-slate-600">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
