// Customer tiers: names, colours, and what each one means (Admin > Customers, drawer, Offers)
export const TIER_ORDER = ["DIAMOND", "PLATINUM", "GOLD", "SILVER", "BRONZE", "NONE"] as const;
export type Tier = (typeof TIER_ORDER)[number];

export const TIER: Record<Tier, { label: string; icon: string; tone: string; hint: string }> = {
  DIAMOND: { label: "Diamond", icon: "💎", tone: "bg-cyan-100 text-cyan-800 ring-cyan-200", hint: "every delivery day + reached the target" },
  PLATINUM: { label: "Platinum", icon: "🏆", tone: "bg-indigo-100 text-indigo-800 ring-indigo-200", hint: "reached the target, missed some days" },
  GOLD: { label: "Gold", icon: "🥇", tone: "bg-amber-100 text-amber-800 ring-amber-200", hint: "close to the target, or every day without the target" },
  SILVER: { label: "Silver", icon: "🥈", tone: "bg-slate-200 text-slate-800 ring-slate-300", hint: "orders about once a week or more" },
  BRONZE: { label: "Bronze", icon: "🥉", tone: "bg-orange-100 text-orange-800 ring-orange-200", hint: "orders now and then" },
  NONE: { label: "No tier", icon: "·", tone: "bg-gray-100 text-gray-500 ring-gray-200", hint: "no order that month" },
};

export function TierBadge({ tier, small = false }: { tier: string; small?: boolean }) {
  const t = TIER[(tier as Tier) in TIER ? (tier as Tier) : "NONE"];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full font-medium ring-1 ${t.tone} ${small ? "px-1.5 py-0 text-[11px]" : "px-2 py-0.5 text-xs"}`} title={t.hint}>
      <span>{t.icon}</span>
      {t.label}
    </span>
  );
}
