"use client";
import { useCallback, useEffect, useState } from "react";

import Link from "next/link";
import { supplierTransaction } from "@/lib/supplierTransaction";
type Offer = {
  id: string;
  vendorName: string;
  entries: { quantity: number }[];
  quantity: number;
  rate: string;
  createdAt: string;
};
type Row = {
  orderQuantity: number;
  mrp: number;
  sellPrice: number;
  costPrice: number;
  snapshotSku: string;
  id: string;
  snapshotName: string;
  unit: string;
  requiredQuantity: number;
  remaining: number;
  currentRate: string;
  offers: Offer[];
};
type Board = {
  prNumber: string;
  status: boolean;
  publicKey: string;
  expiresAt: string;
  items: Row[];
  sourceOrderIds: string[];
};
export default function BidMonitor({ id }: { id: string }) {
  const [board, setBoard] = useState<Board | null>(null),
    [message, setMessage] = useState("");
  const path = "/api/admin/procurement-boards/" + id;
  const refresh = useCallback(async () => {
    try {
      const r = await fetch(path, { cache: "no-store" });
      if (!r.ok) throw new Error("Could not load offers.");
      setBoard(await r.json());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Connection failed");
    }
  }, [path]);
  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);
  if (!board) return <p>{message || "Loading offers…"}</p>;
  const link = location.origin + "/p/" + board.publicKey;
  const open = board.status && new Date(board.expiresAt) > new Date();
  const total =
    board.items
      .flatMap((i) => i.offers)
      .reduce(
        (sum, o) => sum + Math.round(Number(o.rate) * 100) * o.quantity,
        0,
      ) / 100;
  return (
    <section className="space-y-4 text-slate-900">
      <Link className="underline" href="/dashboard/admin/procurement">
        All procurements
      </Link>
      <h1 className="text-2xl font-bold">Supplier offers</h1>
      <p>
        {board.prNumber} · {open ? "Open" : "Closed"} ·{" "}
        {board.sourceOrderIds.length} source orders · Committed ৳
        {total.toFixed(2)}
      </p>
      <p>Closes {new Date(board.expiresAt).toLocaleString()}</p>
      <input
        aria-label="Common supplier link"
        className="w-full rounded border p-2"
        value={link}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <div className="flex gap-4">
        <button
          className="underline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setMessage("Link copied.");
            } catch {
              setMessage("Select the link above and copy it.");
            }
          }}
        >
          Copy supplier link
        </button>
        {open && (
          <button
            className="text-red-700"
            onClick={async () => {
              if (!confirm("Close bidding for every supplier?")) return;
              const res = await fetch(path + "/close", { method: "POST" });
              if (!res.ok) setMessage("Could not close bidding.");
              await refresh();
            }}
          >
            Close bidding
          </button>
        )}
      </div>
      {message && <p role="status">{message}</p>}
      {board.items.map((row) => (
        <article key={row.id} className="space-y-2 rounded border bg-white p-4">
          <h2 className="font-semibold">{row.snapshotName}</h2>
          <p>
            {row.snapshotSku} · Ordered {row.orderQuantity} · MRP ৳{row.mrp} ·
            Selling ৳{row.sellPrice} · Opening ৳{row.costPrice}
          </p>
          <p>
            Required {row.requiredQuantity} · Remaining {row.remaining}{" "}
            {row.unit} · Current ceiling ৳{row.currentRate}
          </p>
          {row.offers.length > 0 && (
            <table className="w-full text-left">
              <thead>
                <tr>
                  {[
                    "Supplier",
                    "Time",
                    "Quantity",
                    "Rate",
                    "Amount",
                    "Receipt",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {row.offers.map((o) => (
                  <tr key={o.id}>
                    <td>{o.vendorName}</td>
                    <td>{new Date(o.createdAt).toLocaleString()}</td>
                    <td>{o.quantity}</td>
                    <td>৳{o.rate}</td>
                    <td>৳{(o.quantity * Number(o.rate)).toFixed(2)}</td>
                    <td>
                      <Receive offer={o} unit={row.unit} refresh={refresh} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      ))}
    </section>
  );
}

function Receive({
  offer,
  unit,
  refresh,
}: {
  offer: Offer;
  unit: string;
  refresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const received = offer.entries.reduce(
    (sum, entry) => sum + entry.quantity,
    0,
  );
  const remaining = offer.quantity - received;
  return (
    <div>
      <p>{received} received</p>
      {remaining > 0 && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const quantity = Number(new FormData(form).get("quantity"));
            setBusy(true);
            setMessage("");
            try {
              await supplierTransaction(
                "/api/admin/supplier-offers/" + offer.id + "/receive",
                { quantity },
              );
              form.reset();
              await refresh();
            } catch (error) {
              setMessage(
                error instanceof Error
                  ? error.message
                  : "Could not save receipt.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            className="w-20 border p-1"
            name="quantity"
            type="number"
            min="1"
            max={remaining}
            required
            aria-label={"Received quantity in " + unit}
          />
          <button className="ml-2 text-teal-800 underline" disabled={busy}>
            Confirm received
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
