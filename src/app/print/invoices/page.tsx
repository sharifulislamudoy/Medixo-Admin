"use client";
// Print invoices on A5 paper: /print/invoices?ids=<order id>,<order id>,…  (opened from Orders → Bulk actions)
// One invoice per page; a long invoice runs onto the next page and the table header repeats.
// Every size is relative (em / %), so the "Size" buttons here and the browser's print "Scale" both make
// the whole invoice bigger or smaller together. Nothing is a fixed pixel width.
import { useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";

type Line = { name: string; generic: string | null; mrp: number; qty: number; value: number; discount: number; net: number };
type Invoice = {
  id: string;
  invoiceNo: string;
  orderDate: string;
  status: string;
  customer: { id: string; shop: string | null; name: string; phone: string; address: string; area: string | null; route: string | null };
  deliveryMan: { name: string; phone: string } | null;
  lines: Line[];
  totals: {
    qty: number;
    value: number;
    discount: number;
    subTotal: number;
    offerPercent: number;
    offerDiscount: number;
    bonusPercent: number;
    bonusDiscount: number;
    special: number;
    payable: number;
  };
  previousDue: number;
};
type Data = { company: { name: string; address: string; phone: string; email: string }; customerSiteUrl: string; printedAt: string; invoices: Invoice[] };

const money = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const time = (d: string) => new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });
const SIZE_KEY = "medixo-invoice-size";
const SIZES = [80, 90, 100, 110, 120, 135, 150];

function Codes({ link }: { link: string }) {
  const bar = useRef<SVGSVGElement>(null);
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (bar.current) JsBarcode(bar.current, link, { format: "CODE128", displayValue: false, margin: 0, height: 40, width: 1 });
    // the bars stretch to the box; height and width follow the font size (em)
    bar.current?.setAttribute("preserveAspectRatio", "none");
    QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).then(setQr).catch(() => setQr(""));
  }, [link]);
  return (
    <div className="codes">
      <svg ref={bar} className="bar" role="img" aria-label={link} />
      {qr && <span className="qr" dangerouslySetInnerHTML={{ __html: qr }} />}
    </div>
  );
}

function InvoiceSheet({ inv, data }: { inv: Invoice; data: Data }) {
  const link = `${data.customerSiteUrl}/orders/${encodeURIComponent(inv.invoiceNo)}`;
  const t = inv.totals;
  const specialPct = t.offerPercent + t.bonusPercent;
  const due = inv.previousDue;
  return (
    <article className="sheet">
      <header className="top">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Logo.png" alt="" className="logo" />
          <div>
            <div className="company">{data.company.name}</div>
            {data.company.address && <div className="muted">{data.company.address}</div>}
            {(data.company.phone || data.company.email) && <div className="muted">{[data.company.phone, data.company.email].filter(Boolean).join(" · ")}</div>}
          </div>
        </div>
        <div className="invmeta">
          <div className="title">INVOICE</div>
          <div>
            No: <b>{inv.invoiceNo}</b>
          </div>
          <div>Date: {date(inv.orderDate)}</div>
          {(inv.status === "CANCELLED" || inv.status === "RETURNED") && <div className="void">{inv.status}</div>}
        </div>
      </header>

      <Codes link={link} />

      <section className="boxes">
        <div className="box">
          <div className="boxhead">Delivery details</div>
          <table className="kv">
            <tbody>
              {inv.customer.shop && (
                <tr>
                  <th>Shop</th>
                  <td>
                    <b>{inv.customer.shop}</b>
                  </td>
                </tr>
              )}
              <tr>
                <th>Customer</th>
                <td>{inv.customer.name}</td>
              </tr>
              <tr>
                <th>Phone</th>
                <td>{inv.customer.phone}</td>
              </tr>
              <tr>
                <th>Address</th>
                <td>{inv.customer.address}</td>
              </tr>
              {(inv.customer.area || inv.customer.route) && (
                <tr>
                  <th>Area</th>
                  <td>{[inv.customer.area, inv.customer.route && `Route ${inv.customer.route}`].filter(Boolean).join(" · ")}</td>
                </tr>
              )}
              {inv.deliveryMan && (
                <tr>
                  <th>Delivery</th>
                  <td>
                    {inv.deliveryMan.name} · {inv.deliveryMan.phone}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="box">
          <div className="boxhead">Amount</div>
          <table className="kv sum">
            <tbody>
              <tr>
                <th>Total value (MRP)</th>
                <td>{money(t.value)}</td>
              </tr>
              <tr>
                <th>Discount</th>
                <td>− {money(t.discount)}</td>
              </tr>
              <tr className="line">
                <th>Total</th>
                <td>{money(t.subTotal)}</td>
              </tr>
              {t.special > 0 && (
                <tr>
                  <th>Special discount{specialPct > 0 ? ` (${specialPct}%)` : ""}</th>
                  <td>− {money(t.special)}</td>
                </tr>
              )}
              <tr className="pay">
                <th>Net payable</th>
                <td>৳ {money(t.payable)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <table className="items">
        <thead>
          <tr>
            <th className="c">Sl</th>
            <th className="l">Product</th>
            <th>MRP</th>
            <th className="c">Qty</th>
            <th>Total value</th>
            <th>Total disc</th>
            <th>Net pay</th>
          </tr>
        </thead>
        <tbody>
          {inv.lines.map((l, i) => (
            <tr key={i}>
              <td className="c">{i + 1}</td>
              <td className="l">
                {l.name}
                {l.generic && <span className="gen"> · {l.generic}</span>}
              </td>
              <td>{money(l.mrp)}</td>
              <td className="c">{l.qty}</td>
              <td>{money(l.value)}</td>
              <td>{money(l.discount)}</td>
              <td>{money(l.net)}</td>
            </tr>
          ))}
          <tr className="total">
            <td className="l" colSpan={3}>
              Total ({inv.lines.length} item{inv.lines.length === 1 ? "" : "s"})
            </td>
            <td className="c">{t.qty}</td>
            <td>{money(t.value)}</td>
            <td>{money(t.discount)}</td>
            <td>{money(t.subTotal)}</td>
          </tr>
        </tbody>
      </table>

      {due !== 0 && (
        <section className={`due ${due < 0 ? "adv" : ""}`}>
          {due > 0 ? (
            <>
              <div>
                Previous due <b>৳ {money(due)}</b>
              </div>
              <div>
                With this invoice <b>৳ {money(due + t.payable)}</b>
              </div>
            </>
          ) : (
            <>
              <div>
                Paid in advance <b>৳ {money(-due)}</b>
              </div>
              <div>
                Left to pay for this invoice <b>৳ {money(Math.max(0, t.payable + due))}</b>
              </div>
            </>
          )}
        </section>
      )}

      <footer className="foot">
        <span>Received by: ____________________</span>
        <span className="muted">Printed {time(data.printedAt)}</span>
      </footer>
    </article>
  );
}

export default function PrintInvoices() {
  const ids = useMemo(() => {
    if (typeof window === "undefined") return [];
    return (new URLSearchParams(window.location.search).get("ids") ?? "").split(",").filter(Boolean);
  }, []);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [size, setSize] = useState(100);
  const printed = useRef(false);

  useEffect(() => {
    try {
      const s = Number(localStorage.getItem(SIZE_KEY));
      if (SIZES.includes(s)) setSize(s);
    } catch {}
  }, []);

  useEffect(() => {
    if (!ids.length) {
      setError("No orders chosen. Go back to Orders, tick the orders and choose Bulk actions → Print invoice.");
      return;
    }
    fetch("/api/admin/invoices/print", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderIds: ids }) })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "Could not load the invoices");
        setData(d);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the invoices"));
  }, [ids]);

  // open the print window once everything (logo, barcodes) is drawn
  useEffect(() => {
    if (!data || printed.current || !data.invoices.length) return;
    printed.current = true;
    const imgs = [...document.images].filter((i) => !i.complete).map((i) => new Promise((ok) => ((i.onload = ok), (i.onerror = ok))));
    Promise.all(imgs).then(() => setTimeout(() => window.print(), 300));
  }, [data]);

  const changeSize = (s: number) => {
    setSize(s);
    try {
      localStorage.setItem(SIZE_KEY, String(s));
    } catch {}
  };

  return (
    <div className="print-root" style={{ fontSize: `${(9 * size) / 100}pt` }}>
      <style>{css}</style>
      <div className="toolbar no-print">
        <b>{data ? `${data.invoices.length} invoice${data.invoices.length === 1 ? "" : "s"} · A5` : "Invoices"}</b>
        <span className="grow" />
        <span>Size</span>
        <button disabled={size <= SIZES[0]} onClick={() => changeSize(SIZES[Math.max(0, SIZES.indexOf(size) - 1)])}>
          A−
        </button>
        <span className="pct">{size}%</span>
        <button disabled={size >= SIZES.at(-1)!} onClick={() => changeSize(SIZES[Math.min(SIZES.length - 1, SIZES.indexOf(size) + 1)])}>
          A+
        </button>
        <button className="primary" disabled={!data} onClick={() => window.print()}>
          Print
        </button>
      </div>
      {error && <p className="err no-print">{error}</p>}
      {!data && !error && <p className="wait no-print">Loading invoices…</p>}
      {data && data.invoices.length < ids.length && (
        <p className="err no-print">{ids.length - data.invoices.length} of the chosen orders were not found (deleted?) and are left out.</p>
      )}
      {data?.invoices.map((inv) => <InvoiceSheet key={inv.id} inv={inv} data={data} />)}
    </div>
  );
}

const css = `
@page { size: A5 portrait; margin: 8mm 7mm; }
html, body { background: #e5e7eb; }
.print-root { color: #111; font-family: Arial, Helvetica, sans-serif; line-height: 1.3; padding-bottom: 2em; }
.print-root .toolbar { position: sticky; top: 0; z-index: 5; display: flex; gap: .6em; align-items: center; padding: .7em 1em; background: #fff; border-bottom: 1px solid #ddd; font-size: 11pt; }
.print-root .toolbar .grow { flex: 1; }
.print-root .toolbar button { border: 1px solid #0F9D8F; color: #0F9D8F; background: #fff; border-radius: .4em; padding: .3em .8em; cursor: pointer; font-weight: 600; }
.print-root .toolbar button.primary { background: #0F9D8F; color: #fff; }
.print-root .toolbar button:disabled { opacity: .4; cursor: default; }
.print-root .toolbar .pct { min-width: 3em; text-align: center; }
.print-root .err { margin: 1.5em auto; max-width: 40em; color: #b91c1c; background: #fef2f2; padding: .8em 1em; border-radius: .4em; font-size: 11pt; }
.print-root .wait { text-align: center; margin-top: 3em; font-size: 11pt; color: #555; }
/* on screen: an A5 sheet (148 mm wide, at least 210 mm tall) */
.sheet { background: #fff; width: 148mm; max-width: 100%; min-height: 210mm; margin: 1.2em auto; padding: 8mm 7mm; box-sizing: border-box; box-shadow: 0 .2em 1em rgba(0,0,0,.12); }
.sheet .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1em; }
.sheet .brand { display: flex; gap: .7em; align-items: center; min-width: 0; }
.sheet .logo { height: 3.6em; width: auto; }
.sheet .company { font-size: 1.55em; font-weight: 700; color: #156A98; line-height: 1.1; }
.sheet .muted { color: #555; font-size: .9em; }
.sheet .invmeta { text-align: right; white-space: nowrap; }
.sheet .invmeta .title { font-size: 1.35em; font-weight: 700; letter-spacing: .12em; color: #0F9D8F; }
.sheet .invmeta .void { margin-top: .2em; border: 1.5px solid #b91c1c; color: #b91c1c; font-weight: 700; padding: 0 .4em; display: inline-block; letter-spacing: .08em; }
.sheet .codes { display: flex; align-items: center; gap: .8em; margin: .6em 0 .5em; }
.sheet .codes .bar { flex: 1; height: 3.2em; width: 100%; display: block; }
.sheet .codes .qr { width: 4.4em; height: 4.4em; flex: none; display: block; }
.sheet .codes .qr svg { width: 100%; height: 100%; display: block; }
.sheet .boxes { display: flex; gap: .6em; margin-bottom: .6em; }
.sheet .box { flex: 1; border: 1px solid #999; border-radius: .3em; padding: .35em .5em; min-width: 0; }
.sheet .boxhead { font-weight: 700; font-size: .85em; text-transform: uppercase; letter-spacing: .06em; color: #156A98; border-bottom: 1px solid #ccc; padding-bottom: .2em; margin-bottom: .25em; }
.sheet table.kv { width: 100%; border-collapse: collapse; }
.sheet table.kv th { text-align: left; font-weight: 400; color: #555; padding: .1em .5em .1em 0; white-space: nowrap; vertical-align: top; width: 1%; }
.sheet table.kv td { padding: .1em 0; vertical-align: top; overflow-wrap: anywhere; }
.sheet table.sum th { width: auto; }
.sheet table.sum td { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.sheet table.sum tr.line th, .sheet table.sum tr.line td { border-top: 1px solid #ccc; padding-top: .2em; }
.sheet table.sum tr.pay th, .sheet table.sum tr.pay td { border-top: 1.5px solid #111; padding-top: .25em; font-weight: 700; font-size: 1.15em; color: #111; }
.sheet table.items { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.sheet table.items th, .sheet table.items td { border: 1px solid #999; padding: .25em .35em; text-align: right; }
.sheet table.items thead th { background: #eef6f8; font-size: .9em; white-space: nowrap; }
.sheet table.items .l { text-align: left; }
.sheet table.items .c { text-align: center; }
.sheet table.items td.l { overflow-wrap: anywhere; }
.sheet table.items .gen { color: #666; font-size: .85em; }
.sheet table.items tr { break-inside: avoid; }
.sheet table.items tr.total td { font-weight: 700; background: #f3f4f6; }
.sheet .due { display: flex; justify-content: space-between; gap: 1em; flex-wrap: wrap; margin-top: .7em; border: 1.5px solid #b45309; background: #fffbeb; border-radius: .3em; padding: .4em .6em; break-inside: avoid; }
.sheet .due.adv { border-color: #047857; background: #ecfdf5; }
.sheet .foot { display: flex; justify-content: space-between; margin-top: 1.4em; font-size: .9em; break-inside: avoid; }
@media print {
  html, body { background: #fff; }
  .no-print { display: none !important; }
  .print-root { padding: 0; }
  .sheet { width: auto; max-width: none; min-height: 0; margin: 0; padding: 0; box-shadow: none; break-after: page; }
  .sheet:last-child { break-after: auto; }
  .sheet table.items thead th, .sheet table.items tr.total td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet .due { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;
