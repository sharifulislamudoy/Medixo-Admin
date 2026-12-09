"use client";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { useParams } from "next/navigation";
import SupplierStatement from "@/components/SupplierStatement";

type Item = {
  id: string;
  snapshotName: string;
  snapshotSku: string;
  unit: string;
  remaining: number;
  requiredQuantity: number;
  currentRate: string;
};
type Board = { vendorName: string; items: Item[]; expiresAt: string };
const inputStyle = "w-full rounded border border-slate-300 px-3 py-2";
const buttonStyle =
  "rounded bg-teal-800 px-4 py-2 text-white disabled:opacity-50";

function OfferForm({
  item,
  base,
  refresh,
}: {
  item: Item;
  base: string;
  refresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const sending = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setMessage("");
    const form = event.currentTarget,
      data = new FormData(form);
    const quantity = Number(data.get("quantity")),
      rate = String(data.get("rate"));
    const storageKey = "offer:" + base + ":" + item.id;
    try {
      const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      const requestId =
        previous?.quantity === quantity && previous.rate === rate
          ? previous.requestId
          : crypto.randomUUID();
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
        "Confirmed: " +
          quantity +
          " × ৳" +
          rate +
          " · receipt " +
          result.receipt,
      );
      form.reset();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Connection failed. Retry the same offer.",
      );
    } finally {
      await refresh();
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-bold">{item.snapshotName}</h2>
      <small>{item.snapshotSku}</small>
      <p className="my-3">
        <strong>
          {item.remaining} / {item.requiredQuantity}
        </strong>{" "}
        {item.unit} remaining · Max <strong>৳{item.currentRate}</strong> per{" "}
        {item.unit}
      </p>
      {item.remaining > 0 && (
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          <label>
            Quantity
            <input
              className={inputStyle}
              name="quantity"
              type="number"
              min="1"
              max={item.remaining}
              step="1"
              required
            />
          </label>
          <label>
            Your rate (৳)
            <input
              className={inputStyle}
              name="rate"
              type="number"
              min="0.01"
              max={item.currentRate}
              step="0.01"
              placeholder={item.currentRate}
              required
            />
          </label>
          <button disabled={busy} className={buttonStyle + " col-span-2"}>
            Confirm offer
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="mt-3 break-words">
          {message}
        </p>
      )}
    </article>
  );
}

export default function SupplierBoard() {
  const { key } = useParams<{ key: string }>();
  const base = "/api/supplier/" + encodeURIComponent(key);
  const [board, setBoard] = useState<Board | null>(null);
  const [state, setState] = useState<"loading" | "login" | "open" | "closed">(
    "loading",
  );
  const [email, setEmail] = useState(""),
    [code, setCode] = useState(""),
    [sent, setSent] = useState(false);
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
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
  return (
    <main className="min-h-screen bg-slate-50 p-5 text-slate-900">
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-2xl font-bold text-teal-900">
          Medixo supplier shortlist
        </h1>
        {state === "loading" && <p>Loading shortlist…</p>}
        {state === "closed" && <p>This shortlist is closed or unavailable.</p>}
        {state === "login" && (
          <form
            onSubmit={auth}
            className="space-y-4 rounded-xl border bg-white p-5"
          >
            <label className="block">
              Registered email
              <input
                className={inputStyle}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                disabled={sent}
                required
              />
            </label>
            {sent && (
              <label className="block">
                email code
                <input
                  className={inputStyle}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  required
                />
              </label>
            )}
            <button disabled={busy} className={buttonStyle}>
              {sent ? "Verify email" : "Send email code"}
            </button>
            {sent && (
              <button
                type="button"
                className="ml-3 underline"
                onClick={() => {
                  setSent(false);
                  setCode("");
                  setMessage("");
                }}
              >
                Change email / resend
              </button>
            )}
          </form>
        )}
        {message && <p role="status">{message}</p>}
        {state === "open" && board && (
          <>
            <div className="flex justify-between">
              <strong>Offering as {board.vendorName}</strong>
              <button
                className="underline"
                onClick={async () => {
                  await fetch(base + "/logout", { method: "POST" });
                  await refresh();
                }}
              >
                Sign out
              </button>
            </div>
            <p>Closes {new Date(board.expiresAt).toLocaleString()}</p>
            <SupplierStatement url={base + "/account"} />
            {board.items.map((item) => (
              <OfferForm
                key={item.id}
                item={item}
                base={base}
                refresh={refresh}
              />
            ))}
          </>
        )}
      </div>
    </main>
  );
}
