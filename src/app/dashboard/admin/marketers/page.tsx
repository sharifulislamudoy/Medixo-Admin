"use client";
// Admin > User Management > Marketers: marketing people (they have no login). Active ones can be chosen
// when a shop signs up; their name and phone are then printed on that shop's invoices.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import MarketerShops from "@/components/admin/MarketerShops";
import { Megaphone, Pencil, Trash2 } from "lucide-react";
import PhoneInput from "@/components/PhoneInput";

type Marketer = { id: string; name: string; phone: string; active: boolean; customers: number };
const input = "mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30";
const EMPTY = { name: "", phone: "" };

export default function MarketersPage() {
  const [rows, setRows] = useState<Marketer[] | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [shopsOf, setShopsOf] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await fetch("/api/admin/marketers", { cache: "no-store" }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (r?.ok) {
      setRows(d);
      setError("");
    } else setError(d?.message || "Could not load the marketers.");
  };
  useEffect(() => void load(), []);

  const send = async (method: string, id: string | null, body: object | undefined, done: string) => {
    setBusy(true);
    const r = await fetch(`/api/admin/marketers${id ? `/${id}` : ""}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    }).catch(() => null);
    const d = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      toast.error(d?.message || "Could not save");
      return false;
    }
    toast.success(done);
    void load();
    return true;
  };
  const reset = () => {
    setForm(EMPTY);
    setEditing(null);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-bold text-gray-800">
          <Megaphone className="text-[#0F9D8F]" /> Marketers
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Marketing people have no login. A new shop picks one at sign-up, and the name and phone are printed on its invoices. For a shop you already have, choose one in Customers.
        </p>
      </div>

      <form
        className="grid grid-cols-1 items-end gap-4 rounded-xl bg-white p-4 sm:p-6 shadow sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send(editing ? "PATCH" : "POST", editing, form, editing ? "Saved" : "Marketer added")) reset();
        }}
      >
        <label className="text-sm text-gray-700">
          Name
          <input className={input} required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="text-sm text-gray-700">
          Phone
          <PhoneInput className={input} required autoComplete="off" value={form.phone} onChange={(phone) => setForm((f) => ({ ...f, phone }))} />
        </label>
        <div className="flex gap-2">
          <button disabled={busy} className="rounded-lg bg-[#0F9D8F] px-5 py-2.5 font-semibold text-white disabled:opacity-40">
            {editing ? "Save" : "Add"}
          </button>
          {editing && (
            <button type="button" onClick={reset} className="rounded-lg border border-gray-300 px-4 py-2.5 text-gray-700">
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!rows && !error && <div className="h-40 animate-pulse rounded-xl bg-white" />}
      {rows && (
        <div className="overflow-x-auto rounded-xl bg-white shadow">
          <ResponsiveTable className="w-full text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-right">Shops</th>
                <th className="px-4 py-3 text-left">At sign-up</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-medium">{m.name}</td>
                  <td className="px-4 py-3">{m.phone}</td>
                  <td className="px-4 py-3 text-right">
                    {m.customers > 0 ? (
                      <button
                        onClick={() => setShopsOf(m.id)}
                        aria-label={`See the ${m.customers} shop(s) of ${m.name}`}
                        className="rounded-full bg-[#0F9D8F]/10 px-3 py-1 font-semibold text-[#0b7268] underline underline-offset-2 hover:bg-[#0F9D8F]/20"
                      >
                        {m.customers}
                      </button>
                    ) : (
                      0
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      disabled={busy}
                      onClick={() => send("PATCH", m.id, { active: !m.active }, m.active ? "Hidden from sign-up" : "Shown at sign-up")}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${m.active ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-600"}`}
                    >
                      {m.active ? "Shown" : "Hidden"}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        aria-label={`Edit ${m.name}`}
                        className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
                        onClick={() => {
                          setEditing(m.id);
                          setForm({ name: m.name, phone: m.phone });
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      {/* someone with shops can only be hidden, so their invoices keep the name */}
                      <button
                        aria-label={`Delete ${m.name}`}
                        disabled={busy || m.customers > 0}
                        title={m.customers > 0 ? "Shops are under this person. Hide them instead." : "Delete"}
                        className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        onClick={async () => {
                          if (confirm(`Delete ${m.name}?`) && (await send("DELETE", m.id, undefined, "Deleted")) && editing === m.id) reset();
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                    No marketers yet. Add the first one above.
                  </td>
                </tr>
              )}
            </tbody>
          </ResponsiveTable>
        </div>
      )}
      {shopsOf && <MarketerShops id={shopsOf} onClose={() => setShopsOf(null)} />}
    </div>
  );
}
