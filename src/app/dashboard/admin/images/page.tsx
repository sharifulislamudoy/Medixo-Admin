"use client";
// Admin > Images: products without a real, working photo.
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { RefreshCw, Search } from "lucide-react";
import ImagePickerField from "@/components/media/ImagePickerField";
import { runImageChecks } from "@/components/admin/ImageHealthAutoCheck";

type Status = "UNCHECKED" | "OK" | "MISSING" | "PLACEHOLDER" | "BROKEN";
type Item = {
  id: string;
  name: string;
  sku: string;
  image: string;
  status: boolean;
  imageStatus: Status;
  imageError: string | null;
  imageCheckedAt: string | null;
  brand: { name: string } | null;
};
type Data = { counts: Record<Status, number>; problems: number; due: number; total: number; page: number; pages: number; items: Item[] };

const LABEL: Record<Status, { text: string; tone: string; help: string }> = {
  BROKEN: { text: "Broken link", tone: "bg-red-100 text-red-800", help: "The photo link does not load any more" },
  MISSING: { text: "No image", tone: "bg-orange-100 text-orange-800", help: "No photo at all" },
  PLACEHOLDER: { text: "Placeholder", tone: "bg-amber-100 text-amber-800", help: "A stand-in (like the Medixo logo), not a product photo" },
  UNCHECKED: { text: "Not checked yet", tone: "bg-gray-100 text-gray-700", help: "New or changed photo, checked on the next run" },
  OK: { text: "OK", tone: "bg-green-100 text-green-800", help: "Real photo, loads fine" },
};

export default function ImagesPage() {
  const [data, setData] = useState<Data | null>(null);
  const [filter, setFilter] = useState<"PROBLEMS" | Status>("PROBLEMS");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [checking, setChecking] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ status: filter, page: String(page) });
    if (q) params.set("q", q);
    const r = await fetch(`/api/admin/images?${params}`, { cache: "no-store" });
    if (r.ok) setData(await r.json());
  }, [filter, page, q]);
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const checkAll = async () => {
    setChecking("Starting…");
    await runImageChecks((remaining, checked) => setChecking(`Checked ${checked}, ${remaining} left…`));
    setChecking(null);
    toast.success("Image check finished");
    void load();
  };

  const setImage = async (item: Item, url: string) => {
    const r = await fetch(`/api/admin/products/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: url }),
    });
    if (!r.ok) return toast.error("Could not save the image");
    await fetch(`/api/admin/images/${item.id}/check`, { method: "POST" });
    toast.success("Image saved and checked");
    void load();
  };

  const recheck = async (item: Item) => {
    const r = await fetch(`/api/admin/images/${item.id}/check`, { method: "POST" });
    if (r.ok) {
      const d = await r.json();
      toast(d.imageStatus === "OK" ? "Loads fine now" : `Still: ${LABEL[d.imageStatus as Status].text}`);
      void load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Product images</h1>
          <p className="mt-1 text-sm text-gray-600">
            Photos are checked automatically every day while the admin panel is open, and right away when a customer&apos;s
            phone cannot load one.
          </p>
        </div>
        <button
          onClick={checkAll}
          disabled={!!checking}
          className="flex items-center gap-2 rounded-lg bg-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          <RefreshCw size={16} className={checking ? "animate-spin" : ""} />
          {checking ?? `Check now${data?.due ? ` (${data.due} due)` : ""}`}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => { setFilter("PROBLEMS"); setPage(1); }}
          className={`rounded-full px-3 py-1 text-sm ${filter === "PROBLEMS" ? "ring-2 ring-[#0F9D8F]" : ""} bg-gray-800 text-white`}
        >
          Need attention ({data?.problems ?? 0})
        </button>
        {(["BROKEN", "MISSING", "PLACEHOLDER", "UNCHECKED", "OK"] as Status[]).map((s) => (
          <button
            key={s}
            title={LABEL[s].help}
            onClick={() => { setFilter(s); setPage(1); }}
            className={`rounded-full px-3 py-1 text-sm ${LABEL[s].tone} ${filter === s ? "ring-2 ring-[#0F9D8F]" : ""}`}
          >
            {LABEL[s].text} ({data?.counts[s] ?? 0})
          </button>
        ))}
        <div className="relative ml-auto">
          <Search className="absolute left-2.5 top-2.5 text-gray-400" size={16} />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search product or SKU"
            className="rounded-lg border border-gray-300 py-2 pl-8 pr-3 text-sm text-black"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data?.items.map((item) => (
          <div key={item.id} className="rounded-xl bg-white p-4 shadow">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-medium text-gray-900">{item.name}</div>
                <div className="text-xs text-gray-500">
                  {item.sku} · {item.brand?.name ?? "—"}{!item.status && " · hidden"}
                </div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${LABEL[item.imageStatus].tone}`}>
                {LABEL[item.imageStatus].text}
              </span>
            </div>
            {item.imageError && <p className="mt-1 text-xs text-red-700">{item.imageError}</p>}
            <p className="mt-1 break-all text-xs text-gray-400">{item.image || "(empty)"}</p>
            <div className="mt-3">
              <ImagePickerField label="Product photo" value={item.image} onChange={(url) => void setImage(item, url)} />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
              <span>{item.imageCheckedAt ? `Checked ${new Date(item.imageCheckedAt).toLocaleString()}` : "Not checked yet"}</span>
              <button onClick={() => recheck(item)} className="text-[#0F9D8F] underline">Check again</button>
            </div>
          </div>
        ))}
      </div>
      {data && data.items.length === 0 && <p className="text-center text-gray-500">Nothing here.</p>}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm text-gray-600">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border px-3 py-1 disabled:opacity-40">Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded border px-3 py-1 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
