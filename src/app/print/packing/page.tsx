"use client";
// Print the packing list on A5 paper (like the invoices): /print/packing?stage=…&slot=…&day=…[&code=<id>]
// Every delivery code starts on a new page. The code is in the table head, so it repeats on every page of a long list.
import { useEffect, useRef, useState } from "react";
import type { Run } from "@/lib/delivery-slot";
import { codeKey, codeName, loadPackingList, plural, runText, type PackingCode, type PackingList, type Stage } from "@/lib/packing";

function Sheet({ c, list }: { c: PackingCode; list: PackingList }) {
  return (
    <article className="sheet">
      <table>
        <thead>
          <tr className="head">
            <th colSpan={5}>
              <div className="headrow">
                <span className="code">{codeName(c)}</span>
                <span className="run">
                  <b>PACKING LIST</b>
                  {runText(list)}
                </span>
              </div>
              <div className="sub">
                <span>{c.deliveryMen.join(", ")}</span>
                <span>
                  {plural(c.invoices.length, "invoice")} · {plural(c.products.length, "product")} · {plural(c.boxes, "box")}
                </span>
              </div>
            </th>
          </tr>
          <tr className="cols">
            <th className="n">Sl</th>
            <th className="l">Product</th>
            <th className="l">Company</th>
            <th className="n">Boxes</th>
            <th className="n">OK</th>
          </tr>
        </thead>
        <tbody>
          {c.products.map((p, i) => (
            <tr key={p.id}>
              <td className="n">{i + 1}</td>
              <td className="l">{p.name}</td>
              <td className="l company">{p.company}</td>
              <td className="n qty">{p.boxes}</td>
              <td className="n">
                <span className="tick" />
              </td>
            </tr>
          ))}
          <tr className="total">
            <td className="l" colSpan={3}>
              Total
            </td>
            <td className="n qty">{c.boxes}</td>
            <td />
          </tr>
        </tbody>
      </table>
      <section className="invoices">
        <h2>Invoices to match</h2>
        <ul>
          {c.invoices.map((i) => (
            <li key={i.id}>
              <span className="tick" />
              <b>{i.invoiceNo}</b>
              <span className="shop">{i.shop}</span>
              <span>{plural(i.boxes, "box")}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className="printed">
        Printed {new Date(list.printedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" })}
      </p>
    </article>
  );
}

export default function PrintPacking() {
  const [list, setList] = useState<PackingList | null>(null);
  const [error, setError] = useState("");
  const printed = useRef(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const only = q.get("code");
    loadPackingList({ stage: (q.get("stage") ?? "") as Stage, slot: (q.get("slot") ?? "") as Run["slot"], day: q.get("day") ?? "" })
      .then((d) => {
        const codes = only ? d.codes.filter((c) => codeKey(c) === only) : d.codes;
        if (!codes.length) setError("No orders to pack for this choice. Go back to Packing list and choose again.");
        setList({ ...d, codes });
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the packing list"));
  }, []);

  // open the print window once the list is drawn
  useEffect(() => {
    if (!list?.codes.length || printed.current) return;
    printed.current = true;
    setTimeout(() => window.print(), 300);
  }, [list]);

  return (
    <div className="print-root">
      <style>{css}</style>
      <div className="toolbar no-print">
        <b>{list ? `Packing list · ${plural(list.codes.length, "code")} · A5` : "Packing list"}</b>
        <span className="grow" />
        <button disabled={!list?.codes.length} onClick={() => window.print()}>
          Print
        </button>
      </div>
      {error && <p className="err no-print">{error}</p>}
      {!list && !error && <p className="wait no-print">Loading the packing list…</p>}
      {list?.codes.map((c) => <Sheet key={codeKey(c)} c={c} list={list} />)}
    </div>
  );
}

const css = `
@page { size: A5 portrait; margin: 8mm 7mm; }
html, body { background: #e5e7eb; }
.print-root { font-size: 9.5pt; color: #000; font-family: Arial, Helvetica, sans-serif; line-height: 1.3; padding-bottom: 2em; }
.print-root .toolbar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; padding: .7em 1em; background: #fff; border-bottom: 1px solid #ddd; font-size: 11pt; }
.print-root .toolbar .grow { flex: 1; }
.print-root .toolbar button { background: #0F9D8F; color: #fff; border-radius: .4em; padding: .3em .8em; cursor: pointer; font-weight: 600; }
.print-root .toolbar button:disabled { opacity: .4; cursor: default; }
.print-root .err { margin: 1.5em auto; max-width: 40em; color: #b91c1c; background: #fef2f2; padding: .8em 1em; border-radius: .4em; font-size: 11pt; }
.print-root .wait { text-align: center; margin-top: 3em; font-size: 11pt; color: #555; }
.sheet { background: #fff; width: 148mm; max-width: 100%; min-height: 210mm; margin: 1.2em auto; padding: 8mm 7mm; box-sizing: border-box; box-shadow: 0 .2em 1em rgba(0,0,0,.12); }
.sheet table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.sheet .head th { text-align: left; font-weight: 400; padding-bottom: .5em; }
.sheet .headrow, .sheet .sub { display: flex; justify-content: space-between; align-items: flex-end; gap: 1em; }
.sheet .code { font-size: 2.2em; font-weight: 800; line-height: 1.1; overflow-wrap: anywhere; }
.sheet .run { text-align: right; white-space: nowrap; }
.sheet .run b { display: block; letter-spacing: .12em; }
.sheet .sub { margin-top: .25em; font-size: .9em; }
.sheet .cols th, .sheet tbody td { border: 1px solid #000; padding: .28em .4em; }
.sheet .cols th { font-size: .88em; border-bottom: 2px solid #000; }
.sheet .n { text-align: center; white-space: nowrap; width: 1%; }
.sheet .l { text-align: left; overflow-wrap: anywhere; }
.sheet .company { font-size: .85em; width: 28%; }
.sheet .qty { font-size: 1.25em; font-weight: 800; }
.sheet tbody tr { break-inside: avoid; }
.sheet .total td { border-top: 2px solid #000; font-weight: 700; }
.sheet .tick { display: inline-block; flex: none; width: 1.05em; height: 1.05em; border: 1px solid #000; vertical-align: middle; }
.sheet .invoices { margin-top: 1em; }
.sheet .invoices h2 { font-weight: 700; border-bottom: 1px solid #000; padding-bottom: .2em; break-after: avoid; }
.sheet .invoices li { display: flex; align-items: center; gap: .6em; padding: .25em 0; border-bottom: 1px dotted #000; break-inside: avoid; }
.sheet .invoices .shop { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.sheet .printed { margin-top: .8em; font-size: .8em; text-align: center; }
@media print {
  html, body { background: #fff; }
  .no-print { display: none !important; }
  .print-root { padding: 0; }
  .sheet { width: auto; max-width: none; min-height: 0; margin: 0; padding: 0; box-shadow: none; break-after: page; }
  .sheet:last-child { break-after: auto; }
}
`;
