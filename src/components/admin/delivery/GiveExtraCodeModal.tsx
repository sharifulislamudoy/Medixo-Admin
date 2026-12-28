"use client";
// A delivery man is absent: give another one an extra code on top of their own.
// Picking the code lists its open deliveries; only the ticked ones are given.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import { tk } from "@/components/admin/ReceivePayment";

export type Rider = {
  id: string;
  name: string;
  code: { id: string; code: string } | null;
  extra: { codeId: string; code: string; orderIds: string[]; amount: number }[];
};
type Order = {
  id: string;
  invoiceNo: string;
  status: "PROCESSING" | "SHIPPED";
  deliverySlot: "MORNING" | "EVENING" | null;
  totalAmount: number;
  customerName: string;
  customerShopName: string | null;
  customerAddress: string;
  items: number;
  rider: { id: string; name: string } | null;
};
type Props = {
  isOpen: boolean;
  riderId: string;
  riders: Rider[];
  codes: { id: string; code: string }[];
  onClose: () => void;
  onDone: () => void;
};

export default function GiveExtraCodeModal(props: Props) {
  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose}>
      <Form key={props.riderId} {...props} />
    </Modal>
  );
}

function Form({ riderId: initial, riders, codes, onClose, onDone }: Props) {
  const [riderId, setRiderId] = useState(initial);
  const [codeId, setCodeId] = useState("");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const rider = riders.find((r) => r.id === riderId);

  useEffect(() => {
    setOrders(null);
    setPicked(new Set());
    setError("");
    if (!codeId) return;
    const c = new AbortController();
    fetch(`/api/admin/delivery/sharing/orders?codeId=${encodeURIComponent(codeId)}`, { cache: "no-store", signal: c.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setOrders)
      .catch(() => !c.signal.aborted && setError("Could not load the deliveries of this code."));
    return () => c.abort();
  }, [codeId, version]);

  // already theirs: shown, but nothing to give
  const free = (orders ?? []).filter((o) => o.rider?.id !== riderId);
  const chosen = free.filter((o) => picked.has(o.id));
  const amount = chosen.reduce((s, o) => s + Math.round(o.totalAmount * 100), 0) / 100;
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  const give = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/delivery/sharing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ riderId, orderIds: chosen.map((o) => o.id) }),
      });
      if (!r.ok) {
        if (r.status === 409) setVersion((v) => v + 1);
        throw new Error((await r.json().catch(() => null))?.message || "Could not give the deliveries");
      }
      toast.success(`${chosen.length} delivery(s) given to ${rider?.name}`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not give the deliveries");
    } finally {
      setBusy(false);
    }
  };

  const select = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 outline-none focus:border-[#0F9D8F]";
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-800">Give extra code</h2>
        <p className="text-sm text-gray-500">Their own code stays. Only the deliveries you tick below are given to them.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700">
          Delivery man
          <select value={riderId} onChange={(e) => { setRiderId(e.target.value); setPicked(new Set()); if (riders.find((r) => r.id === e.target.value)?.code?.id === codeId) setCodeId(""); }} className={select}>
            <option value="">Select</option>
            {riders.map((r) => <option key={r.id} value={r.id}>{r.name}{r.code ? ` (${r.code.code})` : ""}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-gray-700">
          Extra code
          <select value={codeId} disabled={!riderId} onChange={(e) => setCodeId(e.target.value)} className={`${select} disabled:bg-gray-100`}>
            <option value="">Select</option>
            {codes.filter((c) => c.id !== rider?.code?.id).map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
        </label>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {codeId && !error && (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          {!orders ? (
            <p className="py-8 text-center text-sm text-gray-500">Loading deliveries…</p>
          ) : orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">No deliveries left today under this code.</p>
          ) : (
            <>
              <label className="flex cursor-pointer items-center gap-3 border-b border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700">
                <input type="checkbox" className="h-4 w-4 accent-[#0F9D8F]" disabled={!free.length} checked={!!free.length && chosen.length === free.length} onChange={(e) => setPicked(new Set(e.target.checked ? free.map((o) => o.id) : []))} />
                Select all ({free.length})
              </label>
              <ul className="max-h-[42vh] divide-y divide-gray-200 overflow-y-auto">
                {orders.map((o) => {
                  const his = o.rider?.id === riderId;
                  return (
                    <li key={o.id}>
                      <label className={`flex items-start gap-3 px-3 py-2.5 text-sm ${his ? "opacity-60" : "cursor-pointer hover:bg-gray-50"}`}>
                        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#0F9D8F]" disabled={his} checked={his || picked.has(o.id)} onChange={() => toggle(o.id)} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-gray-800">{o.customerShopName || o.customerName}</span>
                          <span className="block text-xs text-gray-500">#{o.invoiceNo} · {o.items} item(s) · {o.deliverySlot ? `${o.deliverySlot === "MORNING" ? "Morning" : "Evening"} · ` : ""}{o.status === "SHIPPED" ? "out for delivery" : "not dispatched yet"}</span>
                          <span className="block truncate text-xs text-gray-500">{o.customerAddress}</span>
                          <span className="block text-xs text-gray-500">Now with: {his ? "already given" : o.rider?.name ?? "nobody"}</span>
                        </span>
                        <span className="font-semibold text-gray-800">{tk(o.totalAmount)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <span className="mr-auto text-sm text-gray-600">{chosen.length > 0 && `${chosen.length} selected · ${tk(amount)}`}</span>
        <button onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">Cancel</button>
        <button onClick={give} disabled={busy || !riderId || !chosen.length} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {busy ? "Saving…" : "Give deliveries"}
        </button>
      </div>
    </div>
  );
}
