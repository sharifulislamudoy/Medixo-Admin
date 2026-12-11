"use client";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Clock, LogOut, Search, X } from "lucide-react";
import SupplierStatement from "@/components/SupplierStatement";

type Item = {
  id: string;
  snapshotName: string;
  snapshotSku: string;
  unit: string;
  remaining: number;
  requiredQuantity: number;
  currentRate: string;
  company: string | null;
};
type Board = { vendorName: string; items: Item[]; expiresAt: string };
type Show = "open" | "all" | "done";

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
const compact =
  "h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
const primary =
  "rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white shadow-sm hover:opacity-90 disabled:opacity-50";

/** One product = one compact row: name + details on top, qty / rate / confirm below (same line on wider screens). */
function OfferRow({ item, base, refresh }: { item: Item; base: string; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const sending = useRef(false);
  const done = item.remaining <= 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setMessage(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const quantity = Number(data.get("quantity"));
    const rate = String(data.get("rate"));
    const storageKey = "offer:" + base + ":" + item.id;
    try {
      // Same requestId for a retried identical offer, so it is never booked twice
      const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      const requestId =
        previous?.quantity === quantity && previous.rate === rate ? previous.requestId : crypto.randomUUID();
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
      setMessage({ ok: true, text: `Confirmed ${quantity} × ৳${rate} · receipt ${result.receipt}` });
      form.reset();
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Connection failed. Retry the same offer." });
    } finally {
      await refresh();
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <li className={`px-3 py-2 sm:px-4 ${done ? "bg-slate-50" : "bg-white"}`}>
      <div className="flex items-center gap-2 sm:gap-4">
        <div className="min-w-0 flex-1">
          <p className={`line-clamp-2 text-[13px] font-semibold leading-tight sm:text-sm ${done ? "text-slate-400" : "text-slate-900"}`} title={item.snapshotName}>
            {item.snapshotName}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 sm:text-xs">
            {item.company && <span className="hidden max-w-[14rem] truncate sm:inline">{item.company}</span>}
            <span>
              Need{" "}
              <b className={done ? "text-slate-400" : "text-teal-800"}>
                {item.remaining}/{item.requiredQuantity}
              </b>{" "}
              {item.unit}
            </span>
            <span>
              Max <b className="text-slate-700">৳{item.currentRate}</b>
            </span>
          </p>
        </div>

        {done ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
            <Check size={12} /> Fully covered
          </span>
        ) : (
          <form onSubmit={submit} className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <input
              className={compact + " w-14 sm:w-24"}
              name="quantity"
              type="number"
              inputMode="numeric"
              min="1"
              max={item.remaining}
              step="1"
              placeholder="Qty"
              aria-label={`Quantity in ${item.unit}`}
              required
            />
            <input
              className={compact + " w-[4.5rem] sm:w-28"}
              name="rate"
              type="number"
              inputMode="decimal"
              min="0.01"
              max={item.currentRate}
              step="0.01"
              placeholder="৳ Rate"
              aria-label="Your rate in taka"
              required
            />
            <button
              disabled={busy}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white shadow-sm hover:opacity-90 disabled:opacity-50"
              aria-label="Confirm offer"
            >
              {busy ? "…" : <Check size={18} />}
            </button>
          </form>
        )}
      </div>
      {message && (
        <p role="status" className={`mt-1 break-words text-xs ${message.ok ? "text-green-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </li>
  );
}

export default function SupplierBoard() {
  const { key } = useParams<{ key: string }>();
  const base = "/api/supplier/" + encodeURIComponent(key);
  const [board, setBoard] = useState<Board | null>(null);
  const [state, setState] = useState<"loading" | "login" | "open" | "closed">("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [show, setShow] = useState<Show>("open");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(base, { cache: "no-store" });
      if (res.status === 401) {
        setState("login");
        setBoard(null);
        return;
      }
      if (res.status === 410 || res.status === 404) {
        setState("closed");
        setBoard(null);
        return;
      }
      if (!res.ok) throw new Error("Could not refresh the shortlist.");
      setBoard(await res.json());
      setState("open");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Connection failed");
    }
  }, [base]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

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

  // Company list with counts, for the filter
  const companies = useMemo(() => {
    const counts = new Map<string, number>();
    board?.items.forEach((i) => {
      const c = i.company || "Other";
      counts.set(c, (counts.get(c) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [board]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (board?.items ?? [])
      .filter((i) => (show === "open" ? i.remaining > 0 : show === "done" ? i.remaining <= 0 : true))
      .filter((i) => !company || (i.company || "Other") === company)
      .filter((i) => !q || i.snapshotName.toLowerCase().includes(q) || i.snapshotSku.toLowerCase().includes(q))
      .sort((a, b) => (a.company || "").localeCompare(b.company || "") || a.snapshotName.localeCompare(b.snapshotName));
  }, [board, search, company, show]);

  const openCount = board?.items.filter((i) => i.remaining > 0).length ?? 0;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/Logo.png" alt="Medixo" className="h-8 w-auto shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-teal-900">
                {state === "open" && board ? board.vendorName : "Medixo supplier"}
              </p>
              {state === "open" && board && (
                <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <Clock size={11} /> Closes {new Date(board.expiresAt).toLocaleString()}
                </p>
              )}
            </div>
          </div>
          {state === "open" && (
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

        {state === "closed" && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-600">
            This shortlist is closed or unavailable.
          </div>
        )}

        {state === "login" && (
          <form onSubmit={auth} className="mx-auto max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h1 className="text-lg font-bold">Supplier sign in</h1>
              <p className="text-sm text-slate-500">We will email you a 6-digit code.</p>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Registered email
              <input
                className={field + " mt-1"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                disabled={sent}
                required
              />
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

        {state === "open" && board && (
          <>
            <SupplierStatement url={base + "/account"} />

            {/* Filters */}
            <div className="sticky top-[57px] z-10 -mx-3 space-y-2 border-b border-slate-200 bg-slate-50/95 px-3 py-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-white sm:px-3">
              <div className="grid grid-cols-[1fr_9rem] gap-2 sm:grid-cols-[1fr_16rem]">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    className={field + " pl-9 pr-8"}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search product"
                    aria-label="Search products"
                  />
                  {search && (
                    <button
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                    >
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
                      ["open", `Need supply (${openCount})`],
                      ["all", "All"],
                      ["done", "Covered"],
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

            {/* Products */}
            {visible.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No products match these filters.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {visible.map((item) => (
                  <OfferRow key={item.id} item={item} base={base} refresh={refresh} />
                ))}
              </ul>
            )}
            {message && (
              <p role="status" className="text-sm text-slate-600">
                {message}
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
