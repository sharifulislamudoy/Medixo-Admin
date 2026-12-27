// Morning / evening deliveries. A "run" is one delivery: a day + a slot (rules: Medixo-API src/lib/delivery-slot.ts)
export type Slot = "MORNING" | "EVENING";
export type Run = { day: string; slot: Slot | "ALL" };

export const slotName = (s: Slot | "ALL" | null | undefined) => (s === "MORNING" ? "Morning" : s === "EVENING" ? "Evening" : "Morning + Evening");
/** Today + n days in Dhaka: "2026-12-27" */
export const dhakaDay = (add = 0) => new Date(Date.now() + (6 + add * 24) * 3600 * 1000).toISOString().slice(0, 10);
/** 28 Dec, for a moment or a "2026-12-28" day */
export const dayText = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00+06:00` : d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
