// Shape of GET /api/admin/reports/pnl (see the backend's src/lib/pnl.ts). All money in taka.
export type PnlSummary = {
  ordersCount: number; ordersValue: number; ordersPayable: number; shopsOrdered: number;
  deliveredOrders: number; fullyReturnedOrders: number;
  grossDelivered: number; sale: number;
  offerDiscount: number; personalOrderDiscount: number; monthlyDiscount: number; personalDiscount: number; discount: number;
  rounding: number; netSale: number; cost: number; costEstimated: number;
  profit: number; margin: number | null; lossFromProducts: number; profitFromProducts: number;
  customerReturns: number; faultReturns: number; missing: number; short: number;
  cancelled: number; cancelledOrders: number; lostSale: number;
  purchased: number; purchasedQty: number;
  /** goods received, and goods sent back to suppliers: purchased = purchaseIn − purchaseReturn */
  purchaseIn: number; purchaseReturn: number;
  /** null when a route is chosen. netSale = actualSale + dueAdded − dueCollected; collected = actualSale + advanceChange */
  actualSale: number | null; dueAdded: number | null; dueCollected: number | null; advanceChange: number | null;
  collected: number; collectedCash: number; collectedBank: number;
  dueNow: number; dueShops: number;
  openOrders: number; openSale: number; openDiscount: number; openRounding: number;
  openNetSale: number; openCost: number; openProfit: number;
};
export type PnlDay = {
  date: string; ordersCount: number; ordersValue: number; ordersPayable: number; deliveredOrders: number;
  sale: number; discount: number; netSale: number; cost: number; profit: number; lossFromProducts: number;
  returns: number; missing: number; short: number; cancelled: number; cancelledOrders: number;
  purchased: number; collected: number; actualSale: number | null;
};
export type PnlProduct = {
  productId: string; name: string; sku: string | null; generic: string | null; brand: string | null; category: string | null;
  orderedQty: number; ordered: number; soldQty: number; sale: number;
  offerDiscount: number; personalOrderDiscount: number; monthlyDiscount: number; personalDiscount: number; discount: number;
  netSale: number; avgCostNow: number | null;
  cost: number; costEstimated: boolean; profit: number; margin: number | null;
  returnedQty: number; returned: number; faultQty: number; fault: number;
  missingQty: number; missing: number; shortQty: number; short: number;
  cancelledQty: number; cancelled: number; purchasedQty: number; purchased: number;
  openQty: number; openSale: number; openDiscount: number; openNetSale: number; openCost: number; openProfit: number; openCostEstimated: boolean;
};
export type PnlArea = {
  routeId: string | null; route: string; areas: string[];
  orders: number; ordersValue: number; ordersPayable: number; shops: number; delivered: number;
  netSale: number; profit: number; returns: number; due: number; dueShops: number;
};
type PnlGroupMoney = {
  qty: number; sale: number; discount: number; netSale: number; cost: number; profit: number; margin: number | null;
  returns: number; costEstimated: boolean;
};
/** one category or company (name null = none set) */
export type PnlGroup = PnlGroupMoney & { name: string | null; products: number };
export type PnlCustomer = PnlGroupMoney & {
  userId: string; name: string; shopName: string | null; phone: string;
  orders: number; ordersPayable: number; deliveredOrders: number; dueNow: number;
};
export type Pnl = {
  period: { from: string; to: string; days: number; route: string | null };
  /** every delivery route, for the route picker */
  routes: { id: string; code: string; areas: string[] }[];
  summary: PnlSummary;
  daily: PnlDay[];
  products: PnlProduct[];
  areas: PnlArea[];
  customers: PnlCustomer[];
  categories: PnlGroup[];
  companies: PnlGroup[];
};

/** "2026-12-05" → "5 Dec" */
export const dayLabel = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** today in Dhaka, "2026-12-20" */
export const dhakaToday = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
export const routeLabel = (a: PnlArea) => (a.areas.length ? `${a.route} (${a.areas.slice(0, 2).join(", ")}${a.areas.length > 2 ? "…" : ""})` : a.route);
