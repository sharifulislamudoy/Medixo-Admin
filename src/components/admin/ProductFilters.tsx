"use client";
// Filter + sort bar shared by Admin > Products and Pricing:
// search, category, company, generic, visible/hidden, price status, sort.
import { useEffect, useRef, useState } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search, X } from "lucide-react";

export type Filters = {
  q: string;
  category: string;
  brandId: string;
  genericId: string;
  status: string;
  price: string;
  sort: string;
  dir: string;
};

export const emptyFilters: Filters = { q: "", category: "", brandId: "", genericId: "", status: "", price: "", sort: "newest", dir: "desc" };

type Option = { id: string; name: string; count: number };
export type Facets = {
  brands: Option[];
  generics: Option[];
  noBrand: number;
  noGeneric: number;
  categories: { value: string; count: number }[];
};

export const PRICE_STATUS: Record<string, string> = {
  ALERT: "Needs attention",
  NO_PRICE: "No price",
  BELOW_MIN: "Profit too low",
  COST_TOO_HIGH: "Cost too close to MRP",
  NO_COST: "No cost yet",
  OK: "Price OK",
};

export const STATUS_TONE: Record<string, string> = {
  OK: "bg-green-100 text-green-800",
  NO_PRICE: "bg-gray-200 text-gray-800",
  BELOW_MIN: "bg-amber-100 text-amber-800",
  COST_TOO_HIGH: "bg-red-100 text-red-800",
  NO_COST: "bg-purple-100 text-purple-800",
};

const SORTS: [string, string][] = [
  ["newest", "Newest"],
  ["name", "Name"],
  ["generic", "Generic"],
  ["brand", "Company"],
  ["category", "Category"],
  ["sku", "SKU"],
  ["stock", "Stock"],
  ["mrp", "MRP"],
  ["sellPrice", "Sell price"],
  ["offMrp", "Discount from MRP"],
  ["margin", "Profit on cost"],
];

/** Only filled filters, as URL query text */
export function filterQuery(f: Partial<Filters> & Record<string, string>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, String(v));
  return p.toString();
}

/** Only the filters that pick products (not sort), for bulk rules */
export const targetFilter = (f: Filters) => ({
  ...(f.q && { q: f.q }),
  ...(f.category && { category: f.category }),
  ...(f.brandId && { brandId: f.brandId }),
  ...(f.genericId && { genericId: f.genericId }),
  ...(f.status && { status: f.status }),
  ...(f.price && { price: f.price }),
});

let facetCache: Promise<Facets> | null = null;
export function useFacets() {
  const [facets, setFacets] = useState<Facets | null>(null);
  useEffect(() => {
    facetCache ??= fetch("/api/admin/catalog/facets", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject()));
    facetCache.then(setFacets).catch(() => (facetCache = null));
  }, []);
  return facets;
}
/** Call after products are added / renamed so the filter choices refresh */
export const refreshFacets = () => (facetCache = null);

/** Readable summary of the active filters, e.g. "Category: MEDICINE · Company: Beximco" */
export function describeFilters(f: Filters, facets: Facets | null) {
  const name = (list: Option[] | undefined, id: string) => (id === "none" ? "none" : list?.find((o) => o.id === id)?.name ?? "…");
  return [
    f.category && `Category: ${f.category.replace(/_/g, " ")}`,
    f.brandId && `Company: ${name(facets?.brands, f.brandId)}`,
    f.genericId && `Generic: ${name(facets?.generics, f.genericId)}`,
    f.status && (f.status === "active" ? "Visible only" : "Hidden only"),
    f.price && PRICE_STATUS[f.price],
    f.q && `Search "${f.q}"`,
  ]
    .filter(Boolean)
    .join(" · ");
}

const box = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]";

/** Type to search a long list (companies, generics) */
function SearchSelect({
  label,
  value,
  options,
  noneCount,
  noneLabel,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  noneCount: number;
  noneLabel: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const current = value === "none" ? noneLabel : options.find((o) => o.id === value)?.name ?? "";
  const t = text.trim().toLowerCase();
  const shown = options.filter((o) => !t || o.name.toLowerCase().includes(t)).slice(0, 80);
  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setText("");
  };
  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          value={open ? text : current}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          placeholder={`All ${label.toLowerCase()}`}
          className={`${box} w-48 pr-7 ${value ? "border-[#0F9D8F] bg-[#0F9D8F]/5" : ""}`}
        />
        {value && (
          <button type="button" onClick={() => pick("")} className="absolute right-2 top-2.5 text-gray-400 hover:text-gray-700" aria-label={`Clear ${label}`}>
            <X size={14} />
          </button>
        )}
      </div>
      {open && (
        <div className="absolute z-30 mt-1 max-h-72 w-72 overflow-y-auto rounded-lg border bg-white py-1 shadow-lg">
          <button type="button" onClick={() => pick("")} className="block w-full px-3 py-1.5 text-left text-sm text-gray-800 hover:bg-gray-50">
            All {label.toLowerCase()}
          </button>
          {noneCount > 0 && (
            <button type="button" onClick={() => pick("none")} className="block w-full px-3 py-1.5 text-left text-sm italic text-gray-600 hover:bg-gray-50">
              {noneLabel} <span className="text-gray-400">({noneCount})</span>
            </button>
          )}
          {shown.map((o) => (
            <button
              type="button"
              key={o.id}
              onClick={() => pick(o.id)}
              className={`block w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50 ${o.id === value ? "font-medium text-[#0F9D8F]" : "text-gray-800"}`}
            >
              {o.name} <span className="text-gray-400">({o.count})</span>
            </button>
          ))}
          {shown.length === 0 && <p className="px-3 py-2 text-sm text-gray-500">No match.</p>}
        </div>
      )}
    </div>
  );
}

export default function ProductFilters({
  value,
  onChange,
  facets,
  show = { status: true, price: true },
  extraSorts = [],
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  facets: Facets | null;
  show?: { status?: boolean; price?: boolean; sort?: boolean };
  /** sort choices shown first, e.g. Pricing's "Most urgent" */
  extraSorts?: [string, string][];
}) {
  const [q, setQ] = useState(value.q);
  // search waits until typing stops
  useEffect(() => setQ(value.q), [value.q]);
  useEffect(() => {
    if (q === value.q) return;
    const t = setTimeout(() => onChange({ ...value, q }), 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof Filters, v: string) => onChange({ ...value, [k]: v });
  const active = !!(value.q || value.category || value.brandId || value.genericId || value.status || value.price);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-sm">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 text-gray-400" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, SKU, generic, company" className={`${box} w-60 pl-8`} />
      </div>
      <select value={value.category} onChange={(e) => set("category", e.target.value)} className={`${box} ${value.category ? "border-[#0F9D8F] bg-[#0F9D8F]/5" : ""}`}>
        <option value="">All categories</option>
        {facets?.categories.map((c) => (
          <option key={c.value} value={c.value}>
            {c.value.replace(/_/g, " ")} ({c.count})
          </option>
        ))}
      </select>
      <SearchSelect label="Companies" value={value.brandId} options={facets?.brands ?? []} noneCount={facets?.noBrand ?? 0} noneLabel="No company" onChange={(v) => set("brandId", v)} />
      <SearchSelect label="Generics" value={value.genericId} options={facets?.generics ?? []} noneCount={facets?.noGeneric ?? 0} noneLabel="No generic" onChange={(v) => set("genericId", v)} />
      {show.status && (
        <select value={value.status} onChange={(e) => set("status", e.target.value)} className={`${box} ${value.status ? "border-[#0F9D8F] bg-[#0F9D8F]/5" : ""}`}>
          <option value="">Visible + hidden</option>
          <option value="active">Visible only</option>
          <option value="hidden">Hidden only</option>
        </select>
      )}
      {show.price && (
        <select value={value.price} onChange={(e) => set("price", e.target.value)} className={`${box} ${value.price ? "border-[#0F9D8F] bg-[#0F9D8F]/5" : ""}`}>
          <option value="">Any price</option>
          {Object.entries(PRICE_STATUS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      )}
      <div className="ml-auto flex items-center gap-1">
        {show.sort !== false && (<>
        <span className="text-sm text-gray-500">Sort</span>
        <select
          value={value.sort}
          onChange={(e) => onChange({ ...value, sort: e.target.value, dir: e.target.value === "newest" ? "desc" : "asc" })}
          className={box}
        >
          {[...extraSorts, ...SORTS].map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => set("dir", value.dir === "asc" ? "desc" : "asc")}
          className="rounded-lg border border-gray-300 p-2 text-gray-700 hover:bg-gray-50"
          title={value.dir === "asc" ? "Low to high / A to Z" : "High to low / Z to A"}
        >
          {value.dir === "asc" ? <ArrowUpNarrowWide size={16} /> : <ArrowDownWideNarrow size={16} />}
        </button>
        </>)}
        {active && (
          <button type="button" onClick={() => onChange({ ...emptyFilters, sort: value.sort, dir: value.dir })} className="ml-1 text-sm text-[#156A98] underline">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
