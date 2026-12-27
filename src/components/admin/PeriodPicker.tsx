"use client";
// Day / week / month / year picker with ‹ › to move one step, or any two dates.
// Weeks run Saturday to Friday. Days are Bangladesh days ("2026-12-20"), never later than today.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayLabel, dhakaToday } from "./pnl-types";

export type PeriodMode = "day" | "week" | "month" | "year" | "custom";
export type Period = { mode: PeriodMode; from: string; to: string };

export const shiftDay = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
/** first day (Saturday) of the week */
export const weekStart = (day: string) => shiftDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 1) % 7));
const monthEnd = (day: string) => {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const min = (a: string, b: string) => (a < b ? a : b);

/** the day / week / month / year that `day` is in, cut at today */
export function periodOf(mode: PeriodMode, day: string): Period {
  const today = dhakaToday();
  const from = mode === "week" ? weekStart(day) : mode === "month" ? `${day.slice(0, 7)}-01` : mode === "year" ? `${day.slice(0, 4)}-01-01` : day;
  const end = mode === "week" ? shiftDay(from, 6) : mode === "month" ? monthEnd(from) : mode === "year" ? `${day.slice(0, 4)}-12-31` : day;
  return { mode, from, to: min(end, today) };
}
/** first day of the next period */
const nextStart = (p: Period) =>
  p.mode === "week" ? shiftDay(p.from, 7) : p.mode === "month" ? shiftDay(monthEnd(p.from), 1) : p.mode === "year" ? `${Number(p.from.slice(0, 4)) + 1}-01-01` : shiftDay(p.from, 1);

export const monthLabel = (day: string) =>
  new Date(`${day.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export const periodLabel = (p: Period) =>
  p.mode === "month" ? monthLabel(p.from) : p.mode === "year" ? p.from.slice(0, 4) : p.from === p.to ? `${dayLabel(p.from)} ${p.from.slice(0, 4)}` : `${dayLabel(p.from)} – ${dayLabel(p.to)} ${p.to.slice(0, 4)}`;

const MODES: [PeriodMode, string][] = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"], ["custom", "Dates"]];
const inp = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F]";
const step = "rounded-lg border border-gray-300 p-2 text-gray-700 hover:bg-gray-50 disabled:opacity-30";

export default function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const today = dhakaToday();
  const next = nextStart(value);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1.5">
        {MODES.map(([m, l]) => (
          <button key={m} onClick={() => onChange(m === "custom" ? { ...value, mode: m } : periodOf(m, value.to))} aria-pressed={value.mode === m}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${value.mode === m ? "bg-[#0F9D8F] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
            {l}
          </button>
        ))}
      </div>
      {value.mode === "custom" ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <input type="date" aria-label="From" className={inp} value={value.from} max={value.to} onChange={(e) => e.target.value && e.target.value <= value.to && onChange({ ...value, from: e.target.value })} />
          to
          <input type="date" aria-label="To" className={inp} value={value.to} min={value.from} max={today} onChange={(e) => e.target.value && e.target.value >= value.from && onChange({ ...value, to: e.target.value })} />
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button className={step} aria-label="Previous" onClick={() => onChange(periodOf(value.mode, shiftDay(value.from, -1)))}><ChevronLeft size={16} /></button>
          <span className="min-w-[9.5rem] text-center text-sm font-semibold text-gray-800">{periodLabel(value)}</span>
          <button className={step} aria-label="Next" disabled={next > today} onClick={() => onChange(periodOf(value.mode, next))}><ChevronRight size={16} /></button>
        </div>
      )}
    </div>
  );
}
