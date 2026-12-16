// Customer activity labels (Admin > Customers, dashboard)
export const ACTIVITY: Record<string, { label: string; tone: string; hint: string }> = {
  INACTIVE: { label: "Inactive", tone: "bg-red-100 text-red-800", hint: "regular, but no order for a while" },
  SLOWING: { label: "Slowing down", tone: "bg-amber-100 text-amber-800", hint: "last 30 days under half of the usual month" },
  NEW: { label: "New", tone: "bg-sky-100 text-sky-800", hint: "first order in the last 30 days" },
  ACTIVE: { label: "Active", tone: "bg-green-100 text-green-800", hint: "orders regularly" },
  OCCASIONAL: { label: "Occasional", tone: "bg-gray-100 text-gray-700", hint: "orders now and then" },
  NEVER: { label: "Never ordered", tone: "bg-gray-100 text-gray-500", hint: "registered, no order" },
};
