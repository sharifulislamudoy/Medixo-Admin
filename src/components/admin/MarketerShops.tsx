"use client";
// The shops one marketer brought in: who they are, and how many orders and how much money so far.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Shop = {
  id: string;
  name: string;
  shopName: string | null;
  phone: string;
  address: string;
  status: string;
  joinedAt: string;
  orders: number;
  amount: number;
  lastOrderAt: string | null;
  due: number;
};
type Data = { marketer: { name: string; phone: string }; shops: Shop[]; totals: { shops: number; orders: number; amount: number; due: number } };

const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

export default function MarketerShops({ id, onClose }: { id: string; onClose: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    fetch(`/api/admin/marketers/${id}/shops`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => live && setData(d))
      .catch(() => live && setError("Could not load the shops. Close this and try again."));
    return () => {
      live = false;
    };
  }, [id]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Shops of this marketer" className="h-full w-full max-w-5xl overflow-y-auto bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-white px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{data ? data.marketer.name : "…"}</h2>
            {data && <p className="text-sm text-gray-500">{data.marketer.phone}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X />
          </button>
        </div>

        <div className="space-y-4 p-4 md:p-6">
          {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {!data && !error && <div className="h-64 animate-pulse rounded-xl bg-white" />}
          {data && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Total label="Shops" value={String(data.totals.shops)} />
                <Total label="Orders" value={String(data.totals.orders)} />
                <Total label="Order amount" value={tk(data.totals.amount)} />
                <Total label="Due" value={tk(data.totals.due)} />
              </div>
              <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
                <ResponsiveTable className="w-full min-w-[820px] text-sm text-gray-800">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Shop</th>
                      <th className="px-4 py-3 text-left">Customer</th>
                      <th className="px-4 py-3 text-left">Address</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Order amount</th>
                      <th className="px-4 py-3 text-right">Due</th>
                      <th className="px-4 py-3 text-left">Last order</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.shops.map((s) => (
                      <tr key={s.id} className="align-top">
                        <td className="px-4 py-3">
                          <div className="font-medium">{s.shopName || "—"}</div>
                          <div className="whitespace-nowrap text-xs text-gray-500">Joined {day(s.joinedAt)}</div>
                          {s.status !== "APPROVED" && <div className="text-xs font-medium text-amber-700">{s.status.toLowerCase()}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <div>{s.name}</div>
                          <a href={`tel:${s.phone}`} className="whitespace-nowrap text-[#0b7268]">
                            {s.phone}
                          </a>
                        </td>
                        <td className="px-4 py-3">{s.address}</td>
                        <td className="px-4 py-3 text-right">{s.orders}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-medium">{tk(s.amount)}</td>
                        <td className={`whitespace-nowrap px-4 py-3 text-right ${s.due > 0 ? "text-amber-700" : ""}`}>{tk(s.due)}</td>
                        <td className="whitespace-nowrap px-4 py-3">{s.lastOrderAt ? day(s.lastOrderAt) : "No order yet"}</td>
                      </tr>
                    ))}
                  </tbody>
                </ResponsiveTable>
              </div>
              <p className="text-xs text-gray-500">Cancelled orders are not counted. Amounts are after discounts and returns.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-xl font-bold text-gray-900">{value}</div>
    </div>
  );
}
