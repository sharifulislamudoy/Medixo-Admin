"use client";
// Admin > Manufacturer logos: the logo of each company, shown on the customer home page.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ImagePlus, Search, X } from "lucide-react";
import MediaLibraryModal from "@/components/media/MediaLibraryModal";

type Company = { id: string; name: string; count: number; logo: string | null };
type Show = "ALL" | "WITHOUT" | "WITH";

export default function ManufacturerLogosPage() {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("ALL");
  const [editing, setEditing] = useState<Company | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const r = await fetch("/api/admin/brand-logos", { cache: "no-store" });
      if (!r.ok) throw new Error();
      setCompanies(await r.json());
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const save = async (company: Company, url: string) => {
    try {
      const r = await fetch(`/api/admin/brand-logos/${company.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.message ?? "Could not save the logo.");
      setCompanies((list) => list?.map((c) => (c.id === company.id ? { ...c, logo: url || null } : c)) ?? list);
      toast.success(url ? `Logo saved: ${company.name}` : `Logo removed: ${company.name}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const shown = useMemo(
    () =>
      (companies ?? []).filter(
        (c) => c.name.toLowerCase().includes(q.trim().toLowerCase()) && (show === "ALL" || (show === "WITH") === !!c.logo),
      ),
    [companies, q, show],
  );
  const missing = companies?.filter((c) => !c.logo).length ?? 0;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-black">Manufacturer logos</h1>
      <p className="mb-5 mt-1 text-gray-600">
        Shown on the customer home page. Until a logo is set, customers see the company name.
        {companies && ` ${missing} of ${companies.length} companies have no logo.`}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company..." className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-gray-700" />
        </div>
        <select value={show} onChange={(e) => setShow(e.target.value as Show)} aria-label="Filter" className="rounded-lg border border-gray-300 px-3 py-2 text-gray-700">
          <option value="ALL">All companies</option>
          <option value="WITHOUT">Without logo</option>
          <option value="WITH">With logo</option>
        </select>
      </div>

      {failed ? (
        <p className="text-gray-600">
          Could not load the companies. <button onClick={load} className="text-[#156A98] underline">Try again</button>
        </p>
      ) : !companies ? (
        <p className="text-gray-500">Loading...</p>
      ) : shown.length === 0 ? (
        <p className="text-gray-500">No company matches.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {shown.map((c) => (
            <div key={c.id} className="flex flex-col rounded-xl bg-white p-3 shadow">
              <button
                type="button"
                onClick={() => setEditing(c)}
                aria-label={`${c.logo ? "Change" : "Add"} logo: ${c.name}`}
                className={`flex h-24 items-center justify-center rounded-lg ${c.logo ? "bg-white" : "border-2 border-dashed border-gray-300 text-gray-400 hover:border-[#0F9D8F] hover:text-[#0F9D8F]"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.logo ? <img src={c.logo} alt="" loading="lazy" className="h-full w-full object-contain" /> : <ImagePlus size={24} />}
              </button>
              <p className="mt-2 break-words text-sm font-medium text-gray-900">{c.name}</p>
              <div className="mt-auto flex items-center justify-between pt-1 text-xs text-gray-500">
                {c.count} product(s)
                {c.logo && (
                  <button type="button" onClick={() => save(c, "")} className="flex items-center gap-0.5 text-red-600 hover:underline">
                    <X size={13} /> Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <MediaLibraryModal isOpen={!!editing} onClose={() => setEditing(null)} onSelect={(url) => editing && save(editing, url)} currentUrl={editing?.logo ?? undefined} />
    </div>
  );
}
