"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Truck,
  Users,
  Package,
  ShoppingCart,
  Megaphone,
  Settings,
  ChevronDown,
  Menu,
  X,
  type LucideIcon,
  BarChart3,
} from "lucide-react";
import ImageHealthAutoCheck from "@/components/admin/ImageHealthAutoCheck";

/** also: other pages that belong to this link (e.g. add / edit forms) */
type Item = { name: string; href: string; also?: string[]; not?: string[] };
type Group = { name: string; icon: LucideIcon; items: Item[] };
type Entry = { name: string; icon: LucideIcon; href: string } | Group;

// The sidebar, by job. Only one group is open at a time, so the menu fits on the screen without scrolling.
const NAV: Entry[] = [
  { name: "Dashboard", icon: LayoutDashboard, href: "/dashboard/admin" },
  {
    name: "Orders & delivery",
    icon: Truck,
    items: [
      { name: "Orders", href: "/dashboard/admin/orders" },
      { name: "Packing list", href: "/dashboard/admin/packing" },
      { name: "Live map", href: "/dashboard/admin/live-map" },
      { name: "Shipment", href: "/dashboard/admin/delivery-shipment" },
      { name: "Delivery Route", href: "/dashboard/admin/delivery-route" },
      { name: "Delivery Boys", href: "/dashboard/admin/delivery-boy" },
      { name: "Invoice details", href: "/dashboard/admin/invoice-details" },
    ],
  },
  {
    // everyone first (shops, delivery men, admins, suppliers), then shop-by-shop work in the order it happens
    name: "User Management",
    icon: Users,
    items: [
      { name: "All users", href: "/dashboard/admin/users" },
      { name: "Customers", href: "/dashboard/admin/customers" },
      { name: "Marketers", href: "/dashboard/admin/marketers" },
      { name: "Dues", href: "/dashboard/admin/dues" },
      { name: "Personal offers", href: "/dashboard/admin/offers" },
      { name: "Customer reviews", href: "/dashboard/admin/reviews" },
      { name: "Activities", href: "/dashboard/admin/user-activities" },
    ],
  },
  {
    name: "Products & pricing",
    icon: Package,
    items: [
      { name: "Products", href: "/dashboard/admin/products" },
      { name: "Pricing", href: "/dashboard/admin/pricing" },
      { name: "Images", href: "/dashboard/admin/images" },
    ],
  },
  {
    name: "Buying",
    icon: ShoppingCart,
    items: [
      { name: "Buying", href: "/dashboard/admin/buying", not: ["/dashboard/admin/buying/history", "/dashboard/admin/buying/invoices"] },
      { name: "Supplier invoices", href: "/dashboard/admin/buying/invoices" },
      { name: "Buying history", href: "/dashboard/admin/buying/history", also: ["/dashboard/admin/procurement"] },
      { name: "Purchases", href: "/dashboard/admin/list-purchases", also: ["/dashboard/admin/add-purchase", "/dashboard/admin/edit-purchase"] },
      { name: "Vendors", href: "/dashboard/admin/vendors" },
    ],
  },
  {
    name: "Website",
    icon: Megaphone,
    items: [
      { name: "Home Sections", href: "/dashboard/admin/home-sections" },
      { name: "Manufacturer logos", href: "/dashboard/admin/manufacturers" },
      { name: "Promotion", href: "/dashboard/admin/promotion-modal" },
      { name: "Advertisement", href: "/dashboard/admin/advertisements" },
      { name: "Marquee", href: "/dashboard/admin/marquee" },
      { name: "Notices", href: "/dashboard/admin/notices" },
    ],
  },
  {
    name: "Reports",
    icon: BarChart3,
    items: [
      { name: "Profit & loss", href: "/dashboard/admin/reports/profit-loss" },
      { name: "Profit reports", href: "/dashboard/admin/reports/profit" },
      { name: "Customer report", href: "/dashboard/admin/reports/customers" },
      { name: "Product demand", href: "/dashboard/admin/demand" },
      { name: "Session analytics", href: "/dashboard/admin/reports/sessions" },
    ],
  },
  { name: "Settings", icon: Settings, href: "/dashboard/admin/settings" },
];

const isGroup = (e: Entry): e is Group => "items" in e;

// a page counts as open for its own address and the pages under it (e.g. /users/123)
function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  if (href === "/dashboard/admin") return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

const itemActive = (pathname: string | null, i: Item) =>
  !(i.not ?? []).some((h) => isActive(pathname, h)) && (isActive(pathname, i.href) || (i.also ?? []).some((h) => isActive(pathname, h)));

const groupOf = (pathname: string | null) =>
  NAV.find((e) => isGroup(e) && e.items.some((i) => itemActive(pathname, i)))?.name ?? null;

function SideNav({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  const [open, setOpen] = useState<string | null>(() => groupOf(pathname));

  // moving to another page opens that page's group
  useEffect(() => {
    const g = groupOf(pathname);
    if (g) setOpen(g);
  }, [pathname]);

  const linkClass = (active: boolean) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
      active ? "bg-gradient-to-r from-[#156A98]/10 to-[#0F9D8F]/10 font-medium text-[#156A98]" : "text-gray-600 hover:bg-gray-100 hover:text-[#0F9D8F]"
    }`;

  return (
    <nav className="space-y-1">
      {NAV.map((e) => {
        const Icon = e.icon;
        if (!isGroup(e)) {
          const active = isActive(pathname, e.href);
          return (
            <Link key={e.href} href={e.href} onClick={onNavigate} className={linkClass(active)}>
              <Icon size={18} className="shrink-0" />
              {e.name}
            </Link>
          );
        }
        const expanded = open === e.name;
        const hasActive = e.items.some((i) => itemActive(pathname, i));
        return (
          <div key={e.name}>
            <button
              type="button"
              onClick={() => setOpen(expanded ? null : e.name)}
              aria-expanded={expanded}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                hasActive ? "font-medium text-[#156A98]" : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <Icon size={18} className="shrink-0" />
              <span className="flex-1">{e.name}</span>
              <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div className="ml-5 mt-0.5 space-y-0.5 border-l border-gray-200 pl-3">
                    {e.items.map((i) => {
                      const active = itemActive(pathname, i);
                      return (
                        <Link
                          key={i.href}
                          href={i.href}
                          onClick={onNavigate}
                          className={`block rounded-md px-3 py-1.5 text-sm transition-colors ${
                            active ? "bg-[#0F9D8F]/10 font-medium text-[#0b7268]" : "text-gray-600 hover:bg-gray-100 hover:text-[#0F9D8F]"
                          }`}
                        >
                          {i.name}
                        </Link>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </nav>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // name of the page on screen, for the phone menu button
  const current =
    NAV.flatMap((e) => (isGroup(e) ? e.items : [{ name: e.name, href: e.href }])).find((i) => itemActive(pathname, i))?.name ?? "Menu";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col print:min-h-0 print:bg-white">
      <ImageHealthAutoCheck />
      {/* Top gradient bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#156A98] via-[#0F9D8F] to-[#156A98] print:hidden" />

      <div className="flex flex-col md:flex-row flex-1">
        <aside className="print:hidden w-full md:w-1/6 md:min-w-[14rem] bg-white shadow-lg p-4 md:p-5 md:sticky md:top-0 md:h-screen md:overflow-y-auto">
          <div className="flex items-center justify-between md:mb-6 md:block">
            <div>
              <Link href="/">
                <h2 className="text-lg md:text-xl font-bold bg-gradient-to-r from-[#156A98] to-[#0F9D8F] bg-clip-text text-transparent">Admin</h2>
              </Link>
              <p className="hidden md:block text-sm text-gray-500 mt-1">Manage your platform</p>
            </div>
            {/* Phone: one button opens the same menu */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
              {current}
            </button>
          </div>

          <div className="hidden md:block">
            <SideNav pathname={pathname} />
          </div>
          {mobileOpen && (
            <div className="md:hidden mt-3">
              <SideNav pathname={pathname} onNavigate={() => setMobileOpen(false)} />
            </div>
          )}
        </aside>

        <main className="w-full md:w-5/6 p-4 md:p-8 print:w-full print:p-0">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
