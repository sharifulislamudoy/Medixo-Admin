"use client";
// The marketer a shop belongs to: printed on its invoices. Chosen at sign-up; the admin can set or change it here.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

type Marketer = { id: string; name: string; phone: string; active: boolean };

export default function CustomerMarketerCard({ userId }: { userId: string }) {
  const [all, setAll] = useState<Marketer[] | null>(null);
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const get = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject()));
    Promise.all([get("/api/admin/marketers"), get(`/api/admin/customers/${userId}/marketer`)])
      .then(([list, own]) => {
        if (!live) return;
        setAll(list);
        setCurrent(own.marketer?.id ?? "");
      })
      .catch(() => {}); // the rest of the customer's page works without this card
    return () => {
      live = false;
    };
  }, [userId]);
  if (!all) return null;

  const change = async (id: string) => {
    setBusy(true);
    const r = await fetch(`/api/admin/customers/${userId}/marketer`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketerId: id || null }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return toast.error("Could not save the marketer");
    setCurrent(id);
    toast.success("Saved. The next invoice you print shows it.");
  };

  return (
    <section className="rounded-xl bg-white p-4 shadow-sm">
      <label className="block font-semibold text-gray-800">
        Marketer
        <select
          value={current}
          disabled={busy}
          onChange={(e) => change(e.target.value)}
          className="mt-2 block w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal text-black"
        >
          <option value="">None</option>
          {all
            .filter((m) => m.active || m.id === current)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.phone}
              </option>
            ))}
        </select>
      </label>
    </section>
  );
}
