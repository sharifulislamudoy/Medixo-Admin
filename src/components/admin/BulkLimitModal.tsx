"use client";
// One order limit for many products: the ticked ones, or everything matching the filter.
import { useState } from "react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import type { BulkTarget } from "@/components/admin/BulkPriceModal";

/** An order limit as typed, or null when it is not a whole number from 1 to 9999 */
export const parseLimit = (v: string) => (/^\d{1,4}$/.test(v.trim()) && Number(v) >= 1 ? Number(v) : null);
export const LIMIT_ERROR = "Order limit must be a whole number from 1 to 9999.";

export default function BulkLimitModal({ isOpen, onClose, target, targetLabel, onDone }: {
  isOpen: boolean;
  onClose: () => void;
  target: BulkTarget | null;
  targetLabel: string;
  onDone: () => void;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const orderLimit = parseLimit(value);
    if (orderLimit === null) return void toast.error(LIMIT_ERROR);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/catalog/order-limit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target, orderLimit }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || d.error || "Failed to save the limit");
      toast.success(`Order limit ${orderLimit} saved for ${d.updated} product(s)`);
      setValue("");
      onDone();
      onClose();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen && !!target} onClose={onClose}>
      <form onSubmit={save} className="p-2 text-left">
        <h2 className="text-xl font-bold text-gray-800">Set order limit</h2>
        <p className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700">{targetLabel}</p>
        <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor="bulk-limit">Maximum per shop, all undelivered orders together</label>
        <input
          id="bulk-limit"
          type="number"
          min="1"
          max="9999"
          step="1"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="5"
          className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]"
        />
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? "Saving..." : "Save limit"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
