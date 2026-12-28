"use client";
// A table that never needs sideways scrolling. Use it instead of <table>. It measures itself and picks, from the
// room it has (not the screen size, so it also works in windows and next to the side menu):
//   1. as designed  2. "compact": smaller text and gaps  3. "cards": every row a card, each value under its column name
// The looks of 2 and 3 are in globals.css (.rt-box). Printing always uses the real table.
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const CONTROLS = "input,button,select,a";

/** On a card: the column name above each value. The name / title cell and anything too wide get a full line. */
function label(table: HTMLTableElement) {
  const head = table.tHead;
  const names: string[] = [];
  let anyControl = false;
  for (const th of Array.from(head?.rows[head.rows.length - 1]?.cells ?? [])) {
    const text = (th.textContent ?? "").replace(/[▲▼△▽↑↓↕⇅]/g, "").trim();
    const control = th.querySelector(CONTROLS);
    if (control) anyControl = true;
    th.toggleAttribute("data-control", !!control);
    th.toggleAttribute("data-select-all", !!control && !text);
    for (let i = 0; i < th.colSpan; i++) names.push(text);
  }
  head?.toggleAttribute("data-control", anyControl);

  for (const row of Array.from(table.rows)) {
    if (row.parentElement === head) continue;
    let column = 0;
    let titled = false;
    for (const cell of Array.from(row.cells)) {
      const name = cell.colSpan > 1 ? "" : (names[column] ?? "");
      column += cell.colSpan;
      if (name) cell.dataset.label = name;
      else delete cell.dataset.label;
      // the first cell with real text is the card's title (a row number or a tick box is not)
      const title = !titled && (cell.textContent ?? "").trim().length > 3 && !/^actions?$/i.test(name);
      if (title) titled = true;
      cell.toggleAttribute("data-title", title);
      cell.toggleAttribute("data-tick", !name && !cell.textContent?.trim() && !!cell.querySelector("input[type=checkbox],input[type=radio]"));
      cell.toggleAttribute("data-wide", cell.colSpan > 1);
    }
  }
}

function widen(table: HTMLTableElement) {
  const tight = Array.from(table.querySelectorAll<HTMLTableCellElement>("td")).filter((td) => td.scrollWidth > td.clientWidth + 1);
  for (const td of tight) td.setAttribute("data-wide", "");
}

export default function ResponsiveTable({ children, ...props }: React.ComponentProps<"table">) {
  const box = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);

  const fit = useCallback(() => {
    const b = box.current;
    const t = table.current;
    if (!b || !t || !b.clientWidth) return;
    b.style.minHeight = `${b.offsetHeight}px`; // keeps the page from jumping while measuring
    // smallest width the table can have in this look
    const needs = () => {
      t.style.width = "0";
      const width = t.offsetWidth;
      t.style.width = "";
      return width;
    };
    delete t.dataset.fit;
    if (needs() > b.clientWidth) {
      const columns = t.tHead?.rows[t.tHead.rows.length - 1]?.cells.length ?? 0;
      const designed = parseFloat(getComputedStyle(t).minWidth) || 0;
      t.style.setProperty("--rt-min", `${Math.round(designed * 0.7 || columns * 72)}px`);
      t.dataset.fit = "compact";
      if (needs() > b.clientWidth) {
        t.dataset.fit = "cards";
        label(t);
        widen(t);
      }
    }
    b.style.minHeight = "";
  }, []);

  useIsoLayoutEffect(() => {
    const b = box.current;
    const t = table.current;
    if (!b || !t) return;
    fit();
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    let width = b.clientWidth;
    const size = new ResizeObserver(() => {
      if (b.clientWidth === width) return;
      width = b.clientWidth;
      later();
    });
    size.observe(b);
    const content = new MutationObserver(later);
    content.observe(t, { childList: true, characterData: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      content.disconnect();
    };
  }, [fit]);

  return (
    <div ref={box} className="rt-box">
      <table ref={table} {...props}>
        {children}
      </table>
    </div>
  );
}
