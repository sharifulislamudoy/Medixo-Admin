"use client";
import { useState, type ReactNode } from "react";
import VisitHistory from "./VisitHistory";

/** Activities: the per-shop table, or every product and page visited since tracking began */
export default function ActivityTabs({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<"shops" | "visits">("shops");
  const cls = (on: boolean) => `border-b-2 px-4 py-2 text-sm font-medium ${on ? "border-[#156A98] text-[#156A98]" : "border-transparent text-gray-500 hover:text-gray-800"}`;
  return (
    <>
      <div className="mb-4 flex border-b border-gray-200">
        <button onClick={() => setTab("shops")} aria-pressed={tab === "shops"} className={cls(tab === "shops")}>
          By shop
        </button>
        <button onClick={() => setTab("visits")} aria-pressed={tab === "visits"} className={cls(tab === "visits")}>
          All-time visits
        </button>
      </div>
      {tab === "shops" ? children : <div className="rounded-lg bg-white p-4 shadow"><VisitHistory /></div>}
    </>
  );
}
