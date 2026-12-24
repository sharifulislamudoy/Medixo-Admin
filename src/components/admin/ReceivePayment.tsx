"use client";
// Receive a shop's due: Full paid (one click) or Part paid (amount; the rest stays due).
// How it came: bank / mobile banking, cash at the office, or cash a delivery man brought.
// For one order (orderId) the money pays that order first; for the shop it pays the oldest dues first.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Banknote, Building2, Bike, CheckCircle2 } from "lucide-react";

type Rider = { id: string; name: string; route: string | null };
let riderCache: Promise<Rider[]> | null = null;
const loadRiders = () =>
  (riderCache ??= fetch("/api/admin/dues-riders", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => ((riderCache = null), [])));

export const tk = (n: number) => `৳${n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const today = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
const paisa = (n: number) => Math.round(n * 100);

type How = "BANK" | "OFFICE" | "RIDER";

export default function ReceivePayment({
  userId,
  due,
  order,
  defaultRiderId,
  allowAdvance = false,
  onDone,
}: {
  userId: string;
  /** what is due now (of the order if given, else of the shop) */
  due: number;
  order?: { id: string; invoiceNo: string } | null;
  defaultRiderId?: string | null;
  /** customer drawer: more than the due is kept as advance */
  allowAdvance?: boolean;
  onDone: () => void;
}) {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [mode, setMode] = useState<"FULL" | "PART">(due > 0 ? "FULL" : "PART");
  const [amount, setAmount] = useState("");
  const [how, setHow] = useState<How>("BANK");
  const [riderId, setRiderId] = useState(defaultRiderId ?? "");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadRiders().then(setRiders);
  }, []);
  useEffect(() => {
    setMode(due > 0 ? "FULL" : "PART");
    setAmount("");
  }, [due, order?.id]);

  const part = Number(amount);
  const partOk = Number.isFinite(part) && part > 0 && (allowAdvance || paisa(part) <= paisa(due));
  const left = mode === "PART" && partOk ? Math.max(0, paisa(due) - paisa(part)) / 100 : 0;
  const advance = mode === "PART" && partOk ? Math.max(0, paisa(part) - paisa(due)) / 100 : 0;
  const take = mode === "FULL" ? due : partOk ? part : 0;

  const save = async () => {
    if (mode === "PART" && !partOk) return toast.error(amount && Number(amount) > due ? `Only ${tk(due)} is due` : "Enter the amount received");
    if (how === "RIDER" && !riderId) return toast.error("Choose the delivery man who brought it");
    if (advance > 0 && !confirm(`${tk(advance)} more than the due. Keep it as advance?`)) return;
    setBusy(true);
    const r = await fetch(`/api/admin/customers/${userId}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full: mode === "FULL",
        amount: mode === "PART" ? part : undefined,
        method: how === "BANK" ? "BANK" : "CASH",
        viaRiderId: how === "RIDER" ? riderId : null,
        orderId: order?.id ?? null,
        note,
        date,
        noAdvance: !allowAdvance,
      }),
    });
    const x = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast.error(x.message || "Could not save");
    toast.success(`${tk(x.payment.amount)} received${x.account.due > 0 ? ` · ${tk(x.account.due)} still due` : " · all paid"}`);
    setAmount("");
    setNote("");
    onDone();
  };

  const Opt = ({ on, onClick, title, children }: { on: boolean; onClick: () => void; title?: string; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-[13px] font-medium transition ${
        on ? "border-[#0F9D8F] bg-[#0F9D8F] text-white" : "border-gray-300 bg-white text-gray-700 hover:border-[#0F9D8F]"
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-gray-600">{order ? `Due on #${order.invoiceNo}` : "Due"}</span>
        <span className={`text-xl font-bold ${due > 0 ? "text-amber-700" : "text-green-700"}`}>{due > 0 ? tk(due) : "Nothing"}</span>
      </div>

      <div className="flex gap-2">
        {due > 0 && (
          <Opt on={mode === "FULL"} onClick={() => setMode("FULL")}>
            <CheckCircle2 size={16} /> Full paid
          </Opt>
        )}
        <Opt on={mode === "PART"} onClick={() => setMode("PART")}>
          {due > 0 ? "Part paid" : "Advance"}
        </Opt>
      </div>

      {mode === "PART" && (
        <div>
          <input
            type="number"
            step="0.01"
            min="0"
            max={allowAdvance ? undefined : due}
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount received"
            className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-lg font-semibold text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30"
          />
          {amount !== "" &&
            (partOk ? (
              <p className={`mt-1 text-sm ${left > 0 ? "text-amber-700" : "text-green-700"}`}>
                {left > 0 ? `${tk(left)} stays due` : advance > 0 ? `${tk(advance)} kept as advance` : "Fully paid"}
              </p>
            ) : (
              <p className="mt-1 text-sm text-red-600">{Number(amount) > due ? `Only ${tk(due)} is due` : "Enter an amount above 0"}</p>
            ))}
        </div>
      )}

      <div>
        <p className="mb-1 text-sm text-gray-600">How did it come?</p>
        {/* short labels so the three fit on one line; the full meaning is in the tooltip */}
        <div className="grid grid-cols-3 gap-2">
          <Opt on={how === "BANK"} onClick={() => setHow("BANK")} title="Paid by bank transfer or bKash">
            <Building2 size={15} /> Bank / bKash
          </Opt>
          <Opt on={how === "OFFICE"} onClick={() => setHow("OFFICE")} title="Cash paid at the office">
            <Banknote size={15} /> Cash
          </Opt>
          <Opt on={how === "RIDER"} onClick={() => setHow("RIDER")} title="A delivery man brought the money">
            <Bike size={15} /> Delivery man
          </Opt>
        </div>
        {how === "RIDER" && (
          <select value={riderId} onChange={(e) => setRiderId(e.target.value)} className="mt-2 block w-full rounded-lg border border-gray-300 px-3 py-2 text-black">
            <option value="">Choose the delivery man…</option>
            {riders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.route ? ` (${r.route})` : ""}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex gap-2">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={how === "BANK" ? "Transaction ID (optional)" : "Note (optional)"} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-black" />
        <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-2 text-sm text-black" />
      </div>

      <button
        type="button"
        disabled={busy || take <= 0}
        onClick={save}
        className="w-full rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] py-2.5 font-semibold text-white disabled:bg-none disabled:bg-gray-300"
      >
        {busy ? "Saving…" : take > 0 ? `Save · ${tk(take)} received` : "Enter the amount"}
      </button>
    </div>
  );
}
