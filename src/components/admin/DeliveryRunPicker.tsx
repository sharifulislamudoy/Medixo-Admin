"use client";
// Which delivery? A day and Morning / Evening, with how many orders wait for each.
// Used by Dispatch (status PROCESSING) and Buying > Start (status OPEN: not on a buying list yet).
import { useEffect, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import { dayText, dhakaDay, type Run } from "@/lib/delivery-slot";

type Counts = { day: string; morning: number; evening: number; noSlot: number; later: number; nextDay: string | null };

export default function DeliveryRunPicker({
  status, value, onChange, both = false, disabled = false,
}: {
  status: "PROCESSING" | "OPEN";
  value: Run | null;
  onChange: (run: Run | null) => void;
  /** also offer "both" (buying for the morning and the evening together) */
  both?: boolean;
  disabled?: boolean;
}) {
  const [day, setDay] = useState(value?.day ?? dhakaDay());
  const [counts, setCounts] = useState<Counts | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!day) return;
    const c = new AbortController();
    setCounts(null);
    setFailed(false);
    fetch(`/api/admin/delivery-runs?status=${status}&day=${day}`, { cache: "no-store", signal: c.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setCounts)
      .catch(() => !c.signal.aborted && setFailed(true));
    return () => c.abort();
  }, [day, status]);

  const pickDay = (d: string) => {
    setDay(d);
    onChange(d && value ? { ...value, day: d } : null);
  };
  const choices = [
    { slot: "MORNING", label: "Morning", Icon: Sun, n: counts?.morning },
    { slot: "EVENING", label: "Evening", Icon: Moon, n: counts?.evening },
    ...(both ? [{ slot: "ALL", label: "Both", Icon: SunMoon, n: counts ? counts.morning + counts.evening : undefined }] : []),
  ] as { slot: Run["slot"]; label: string; Icon: typeof Sun; n: number | undefined }[];

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-gray-700">
        Delivery day
        <input
          type="date"
          value={day}
          disabled={disabled}
          onChange={(e) => pickDay(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/30"
        />
      </label>
      <div className={`grid gap-3 ${both ? "grid-cols-3" : "grid-cols-2"}`} role="radiogroup" aria-label="Morning or evening">
        {choices.map(({ slot, label, Icon, n }) => {
          const on = value?.slot === slot;
          return (
            <button
              key={slot}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled || !day}
              onClick={() => onChange({ day, slot })}
              className={`rounded-lg border px-3 py-3 text-center transition disabled:opacity-50 ${on ? "border-[#0F9D8F] bg-[#0F9D8F]/10 text-[#0B7A6F]" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}
            >
              <span className="flex items-center justify-center gap-2 font-semibold">
                <Icon size={17} /> {label}
              </span>
              <span className="mt-0.5 block text-xs text-gray-500">{n === undefined ? "…" : `${n} order${n === 1 ? "" : "s"}`}</span>
            </button>
          );
        })}
      </div>
      {failed && <p className="text-xs text-red-600">Could not count the orders. Check the connection and choose the day again.</p>}
      {counts && counts.noSlot > 0 && (
        <p className="text-xs text-gray-600">
          + {counts.noSlot} order{counts.noSlot === 1 ? "" : "s"} without a slot (placed before slots existed) {counts.noSlot === 1 ? "is" : "are"} included in whichever you choose.
        </p>
      )}
      {counts && counts.later > 0 && counts.nextDay && (
        <p className="text-xs text-gray-600">
          {counts.later} order{counts.later === 1 ? " is" : "s are"} for a later day and stay{counts.later === 1 ? "s" : ""} here.{" "}
          <button type="button" disabled={disabled} onClick={() => pickDay(counts.nextDay!)} className="font-medium text-[#156A98] underline">
            Next: {dayText(counts.nextDay)}
          </button>
        </p>
      )}
    </div>
  );
}
