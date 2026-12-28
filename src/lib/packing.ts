// Packing list: total boxes of every product per delivery code (Medixo-API src/packing/packing.controller.ts)
import { dayText, slotName, type Run } from "@/lib/delivery-slot";

export type Stage = "PROCESSING" | "SHIPPED";
export type PackingCode = {
  /** null = the shop has no delivery code yet */
  id: string | null;
  code: string | null;
  deliveryMen: string[];
  boxes: number;
  invoices: { id: string; invoiceNo: string; shop: string; boxes: number }[];
  products: { id: string; name: string; company: string | null; boxes: number; invoices: number }[];
};
export type PackingList = Run & {
  stage: Stage;
  printedAt: string;
  /** orders of this delivery still Pending: not on the list yet */
  notProcessed: number;
  /** waiting orders for a later day */
  later: number;
  nextDay: string | null;
  codes: PackingCode[];
};

export const codeKey = (c: PackingCode) => c.id ?? "none";
export const codeName = (c: PackingCode) => c.code ?? "No code";
export const plural = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : word.endsWith("x") ? "es" : "s"}`;
/** "Morning delivery, 29 Dec" / "Dispatched 28 Dec (Morning)" */
export const runText = (l: Run & { stage: Stage }) =>
  l.stage === "SHIPPED" ? `Dispatched ${dayText(l.day)} (${slotName(l.slot)})` : `${slotName(l.slot)} delivery, ${dayText(l.day)}`;

export async function loadPackingList(q: Run & { stage: Stage }, signal?: AbortSignal): Promise<PackingList> {
  const r = await fetch(`/api/admin/packing-list?${new URLSearchParams({ stage: q.stage, slot: q.slot, day: q.day })}`, { cache: "no-store", signal });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || "Could not load the packing list");
  return d;
}
