"use client";
// MRP / cost / sell price inputs with live numbers: purchase discount, discount from MRP, margin on cost.
// Used in the product create and edit forms. The server checks the same rules again.

export type PriceForm = { mrp: string; costPrice: string; sellPrice: string };

const inputClass =
  "w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none text-black";

const num = (v: string) => (v.trim() === "" ? null : Number(v));
const pct = (v: number | null) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(2)}%`);
/** lowest allowed price: cost + minimum profit, rounded UP to the paisa (same as the server) */
export const floorPrice = (cost: number, m: number) => Math.ceil((Math.round(cost * 100) * (100 + m)) / 100 - 1e-9) / 100;

/** Problems that block saving (sell above MRP, bad numbers) */
export function priceErrors(f: PriceForm) {
  const mrp = num(f.mrp), cost = num(f.costPrice), sell = num(f.sellPrice);
  const errors: string[] = [];
  for (const [v, name] of [[mrp, "MRP"], [cost, "Cost"], [sell, "Sell price"]] as const)
    if (v != null && (!Number.isFinite(v) || v < 0)) errors.push(`${name} must be 0 or more.`);
  if (mrp != null && sell != null && mrp > 0 && Math.round(sell * 100) > Math.round(mrp * 100)) errors.push("Sell price cannot be above MRP.");
  return errors;
}

/** Sends only filled fields; an empty field keeps the saved value */
export function priceBody(f: PriceForm) {
  const out: Record<string, number> = {};
  if (f.mrp.trim() !== "") out.mrp = Number(f.mrp);
  if (f.costPrice.trim() !== "") out.costPrice = Number(f.costPrice);
  if (f.sellPrice.trim() !== "") out.sellPrice = Number(f.sellPrice);
  return out;
}

/** sell price under cost + minimum profit */
export function belowMinimum(f: PriceForm, minMargin: number) {
  const cost = num(f.costPrice), sell = num(f.sellPrice);
  return cost != null && sell != null && cost > 0 && sell > 0 && Math.round(sell * 100) < Math.round(floorPrice(cost, minMargin) * 100);
}

export default function PriceFields({
  value,
  onChange,
  minMargin,
  note,
}: {
  value: PriceForm;
  onChange: (v: PriceForm) => void;
  /** minimum profit on cost, % (from Pricing settings) */
  minMargin: number;
  note?: string;
}) {
  const mrp = num(value.mrp) ?? 0;
  const cost = num(value.costPrice) ?? 0;
  const sell = num(value.sellPrice) ?? 0;
  const purchase = mrp > 0 && cost > 0 ? ((mrp - cost) / mrp) * 100 : null;
  const offMrp = mrp > 0 && sell > 0 ? ((mrp - sell) / mrp) * 100 : null;
  const margin = cost > 0 && sell > 0 ? ((sell - cost) / cost) * 100 : null;
  const errors = priceErrors(value);
  const set = (k: keyof PriceForm) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });

  const floor = cost > 0 ? floorPrice(cost, minMargin) : null;
  const warn: string[] = [];
  if (sell > 0 && cost > 0 && sell < cost) warn.push("Sell price is below cost: every box loses money.");
  else if (belowMinimum(value, minMargin)) warn.push(`Profit is under the ${minMargin}% minimum.`);
  if (floor != null && mrp > 0 && floor > mrp) warn.push(`Cost + ${minMargin}% is above MRP: this product cannot make the minimum profit. Buy it cheaper.`);

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-semibold text-gray-800">Price</h3>
        <span className="text-xs text-gray-500">Minimum profit {minMargin}% on cost</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <label className="text-sm text-gray-700">
          MRP ৳
          <input type="number" step="0.01" min="0" value={value.mrp} onChange={set("mrp")} className={inputClass} />
        </label>
        <label className="text-sm text-gray-700">
          Cost ৳
          <input type="number" step="0.01" min="0" value={value.costPrice} onChange={set("costPrice")} className={inputClass} />
        </label>
        <label className="text-sm text-gray-700">
          Sell price ৳
          <input type="number" step="0.01" min="0" value={value.sellPrice} onChange={set("sellPrice")} className={inputClass} />
        </label>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-gray-600">
        <div>
          Purchase discount <div className="text-sm font-medium text-gray-800">{pct(purchase)}</div>
        </div>
        <div>
          Discount from MRP <div className="text-sm font-medium text-gray-800">{pct(offMrp)}</div>
        </div>
        <div>
          Profit on cost{" "}
          <div className={`text-sm font-medium ${margin != null && margin < 0 ? "text-red-600" : "text-gray-800"}`}>{pct(margin)}</div>
        </div>
      </div>
      {floor != null && (!mrp || floor <= mrp) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-600">
          Lowest allowed price: ৳{floor.toFixed(2)}
          {Math.round(sell * 100) !== Math.round(floor * 100) && (
            <button
              type="button"
              onClick={() => onChange({ ...value, sellPrice: floor.toFixed(2) })}
              className="rounded border border-gray-300 bg-white px-2 py-1 text-gray-700 hover:bg-gray-100"
            >
              Use ৳{floor.toFixed(2)}
            </button>
          )}
        </div>
      )}
      {errors.map((e) => (
        <p key={e} className="mt-2 text-sm text-red-600">{e}</p>
      ))}
      {!errors.length &&
        warn.map((w) => (
          <p key={w} className="mt-2 text-sm text-amber-700">{w}</p>
        ))}
      {note && <p className="mt-2 text-xs text-gray-500">{note}</p>}
    </div>
  );
}
