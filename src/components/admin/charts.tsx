"use client";
// Small SVG charts for the admin panel (no chart library needed).
//   <BarChart>    bars per day (one or more series side by side), hover shows the exact amounts
//   <DonutChart>  share of a whole (e.g. orders by route), with a legend that lists every slice
// Colours: fixed order, never cycled (validated categorical palette). Loss bars use red.
import { useMemo, useState } from "react";

export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export const PROFIT = "#008a17";
export const LOSS = "#ec4647";
const OTHER = "#9ca3af";

export const tk = (n: number) =>
  `৳${n.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
/** short axis label: 1.2L, 35k */
const short = (n: number) => {
  const a = Math.abs(n);
  const s = n < 0 ? "-" : "";
  if (a >= 1e7) return `${s}${+(a / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `${s}${+(a / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `${s}${+(a / 1e3).toFixed(1)}k`;
  return `${s}${Math.round(a)}`;
};
/** 3 or 4 round steps covering min..max */
function ticks(min: number, max: number) {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => span / s <= 4) ?? 10 * pow;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export type BarSeries = { name: string; values: number[]; color?: string; /** red bars below zero */ signed?: boolean };

export function BarChart({ labels, series, height = 220, empty = "No data in this period" }: { labels: string[]; series: BarSeries[]; height?: number; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values);
  const hasData = all.some((v) => v !== 0);
  const tk_ = ticks(Math.min(0, ...all), Math.max(0, ...all));
  const W = 560;
  const H = height;
  const left = 40;
  const right = 8;
  const top = 10;
  const bottom = 26;
  const lo = tk_[0];
  const hi = tk_[tk_.length - 1];
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom);
  const n = labels.length;
  const slot = (W - left - right) / Math.max(1, n);
  const groupW = Math.min(slot * 0.72, 18 * series.length + 2 * (series.length - 1));
  const barW = Math.max(2, (groupW - 2 * (series.length - 1)) / series.length);
  const every = Math.ceil(n / 7);

  return (
    <div className="relative w-full">
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-4 text-xs text-gray-600">
          {series.map((s, i) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color ?? SERIES[i] }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      {!hasData ? (
        <div className="flex items-center justify-center rounded-lg border border-dashed border-gray-200 text-sm text-gray-400" style={{ height: H * 0.6 }}>{empty}</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" onMouseLeave={() => setHover(null)}>
          {tk_.map((v) => (
            <g key={v}>
              <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#9ca3af" : "#eef0f3"} strokeWidth={1} />
              <text x={left - 6} y={y(v) + 3.5} textAnchor="end" fontSize={11} fill="#6b7280">{short(v)}</text>
            </g>
          ))}
          {labels.map((l, i) => {
            const x0 = left + slot * i + (slot - groupW) / 2;
            return (
              <g key={l + i}>
                {hover === i && <rect x={left + slot * i} y={top} width={slot} height={H - top - bottom} fill="#f3f4f6" />}
                {series.map((s, k) => {
                  const v = s.values[i] ?? 0;
                  const yv = y(v);
                  const y0 = y(0);
                  const h = Math.abs(y0 - yv);
                  const color = s.signed && v < 0 ? LOSS : s.color ?? SERIES[k];
                  const r = Math.min(4, barW / 2, h);
                  const x = x0 + k * (barW + 2);
                  // rounded at the data end, square on the baseline
                  const d = v >= 0
                    ? `M${x},${y0} V${yv + r} Q${x},${yv} ${x + r},${yv} H${x + barW - r} Q${x + barW},${yv} ${x + barW},${yv + r} V${y0} Z`
                    : `M${x},${y0} V${yv - r} Q${x},${yv} ${x + r},${yv} H${x + barW - r} Q${x + barW},${yv} ${x + barW},${yv - r} V${y0} Z`;
                  return h > 0 ? <path key={s.name} d={d} fill={color} /> : null;
                })}
                {i % every === 0 && (
                  <text x={left + slot * i + slot / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="#6b7280">{l}</text>
                )}
                <rect x={left + slot * i} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {hasData && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={{ left: `${Math.min(80, Math.max(0, ((left + slot * hover + slot / 2) / W) * 100 - 10))}%`, top: 28 }}
        >
          <div className="mb-1 font-semibold text-gray-800">{labels[hover]}</div>
          {series.map((s, k) => {
            const v = s.values[hover] ?? 0;
            return (
              <div key={s.name} className="flex items-center justify-between gap-4 text-gray-700">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-sm" style={{ background: s.signed && v < 0 ? LOSS : s.color ?? SERIES[k] }} />
                  {s.signed && v < 0 ? "Loss" : s.name}
                </span>
                <b className="tabular-nums">{tk(s.signed ? Math.abs(v) : v)}</b>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export type Slice = { label: string; value: number; note?: string };

/** Up to 7 slices; the rest are folded into "Other". */
export function DonutChart({ slices, total, center, empty = "Nothing to show" }: { slices: Slice[]; total?: string; center?: string; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = useMemo(() => {
    const pos = slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
    if (pos.length <= 7) return pos;
    const rest = pos.slice(6);
    return [...pos.slice(0, 6), { label: `Other (${rest.length})`, value: rest.reduce((s, x) => s + x.value, 0) }];
  }, [slices]);
  const sum = shown.reduce((s, x) => s + x.value, 0);
  if (!sum) return <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-gray-200 text-sm text-gray-400">{empty}</div>;
  const R = 70;
  const r = 44;
  let a0 = -Math.PI / 2;
  const color = (i: number) => (shown[i].label.startsWith("Other (") ? OTHER : SERIES[i]);
  const arcs = shown.map((s, i) => {
    const a = (s.value / sum) * Math.PI * 2;
    const a1 = a0 + a;
    const big = a > Math.PI ? 1 : 0;
    const p = (ang: number, rad: number) => `${80 + rad * Math.cos(ang)},${80 + rad * Math.sin(ang)}`;
    const d = shown.length === 1
      ? `M${p(0, R)} A${R},${R} 0 1 1 ${p(Math.PI, R)} A${R},${R} 0 1 1 ${p(0, R)} M${p(0, r)} A${r},${r} 0 1 0 ${p(Math.PI, r)} A${r},${r} 0 1 0 ${p(0, r)} Z`
      : `M${p(a0, R)} A${R},${R} 0 ${big} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${big} 0 ${p(a0, r)} Z`;
    a0 = a1;
    return { d, i };
  });
  const h = hover !== null ? shown[hover] : null;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0" onMouseLeave={() => setHover(null)}>
        {arcs.map(({ d, i }) => (
          <path key={i} d={d} fill={color(i)} stroke="#fff" strokeWidth={2} fillRule="evenodd" opacity={hover === null || hover === i ? 1 : 0.45}
            onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
        ))}
        <text x={80} y={76} textAnchor="middle" fontSize={h ? 11 : 10} fill="#6b7280">{h ? h.label.slice(0, 16) : center ?? "Total"}</text>
        <text x={80} y={92} textAnchor="middle" fontSize={13} fontWeight={700} fill="#111827">{h ? `${Math.round((h.value / sum) * 1000) / 10}%` : total ?? `৳${short(sum)}`}</text>
      </svg>
      <ul className="w-full min-w-0 space-y-1 text-xs">
        {shown.map((s, i) => (
          <li key={s.label} className={`flex items-center justify-between gap-3 rounded px-1.5 py-1 ${hover === i ? "bg-gray-100" : ""}`}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="inline-flex min-w-0 items-center gap-1.5 text-gray-700">
              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color(i) }} />
              <span className="min-w-0 break-words">{s.label}{s.note ? <span className="text-gray-400"> · {s.note}</span> : null}</span>
            </span>
            <span className="shrink-0 tabular-nums text-gray-800">
              <b>{Math.round((s.value / sum) * 1000) / 10}%</b> <span className="text-gray-500">{tk(s.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
