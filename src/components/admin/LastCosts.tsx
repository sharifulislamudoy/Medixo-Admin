/** One earlier buy of a product, as the API sends it (newest first) */
export interface LastCost {
  cost: number;
  /** YYYY-MM-DD */
  date: string;
  supplier: string | null;
}

const shortDate = (day: string) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });

/** The last two buying costs, shown under the cost field of a purchase line. */
export default function LastCosts({ costs }: { costs?: LastCost[] }) {
  if (!costs) return null;
  if (costs.length === 0) return <div className="mt-1 text-xs text-gray-500">No earlier purchase</div>;
  return (
    <dl className="mt-1 space-y-0.5 text-xs whitespace-nowrap">
      {costs.map((c, i) => (
        <div key={i} title={c.supplier ?? undefined} className={i === 0 ? "text-gray-900" : "text-gray-600"}>
          <dt className="inline">{i === 0 ? "Last" : "Before that"}: </dt>
          <dd className="inline">
            <span className="font-semibold">৳{c.cost.toFixed(2)}</span>{" "}
            <span className="text-gray-500">({shortDate(c.date)})</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
