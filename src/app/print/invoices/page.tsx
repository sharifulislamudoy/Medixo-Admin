"use client";
// Print invoices on A5 paper: /print/invoices?ids=<order id>,<order id>,…  (opened from Orders → Bulk actions)
// One invoice per page; a long invoice runs onto the next page and the table header repeats.
// Every size is relative (em / %), so the "Size" buttons here and the browser's print "Scale" both make
// the whole invoice bigger or smaller together. Nothing is a fixed pixel width.
import { useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";

type Line = { name: string; mrp: number; qty: number; value: number; discount: number; net: number };
type Invoice = {
  id: string;
  invoiceNo: string;
  orderDate: string;
  orderedAt: string;
  dispatchedAt: string | null;
  status: string;
  paymentStatus: "DUE" | "PARTIAL_PAID" | "PAID";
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
    round: number;
    payable: number;
  };
  previousDue: number;
};
type Data = { company: { name: string; address: string; phone: string; email: string; website: string }; customerSiteUrl: string; printedAt: string; invoices: Invoice[] };

const money = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const D = { timeZone: "Asia/Dhaka" } as const;
const date = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", ...D });
const dateTime = (d: string) =>
  `${date(d)}, ${new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, ...D })}`;
const PAY: Record<Invoice["paymentStatus"], string> = { DUE: "UNPAID", PARTIAL_PAID: "PARTLY PAID", PAID: "PAID" };
const SIZE_KEY = "medixo-invoice-size";
const SIZES = [80, 90, 100, 110, 120, 135, 150];

function Codes({ link }: { link: string }) {
  const bar = useRef<SVGSVGElement>(null);
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (bar.current) JsBarcode(bar.current, link, { format: "CODE128", displayValue: false, margin: 0, height: 30, width: 1, lineColor: "#000" });
    bar.current?.setAttribute("preserveAspectRatio", "none");
    QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [link]);
  return (
    <div className="codes">
      <div className="codecol">
        <svg ref={bar} className="bar" role="img" aria-label={link} />
        <div className="scan">Scan to see this order</div>
      </div>
      {qr && <span className="qr" dangerouslySetInnerHTML={{ __html: qr }} />}
    </div>
  );
}

function InvoiceSheet({ inv, data }: { inv: Invoice; data: Data }) {
  const link = `${data.customerSiteUrl}/orders/${encodeURIComponent(inv.invoiceNo)}`;
  const t = inv.totals;
  const specialPct = t.offerPercent + t.bonusPercent;
  const due = inv.previousDue;
  const c = data.company;
  return (
    <article className="sheet">
      <header className="top">
        <div className="brand">
          <div className="brandrow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/Logo.png" alt="" className="logo" />
            <div className="company">{c.name}</div>
          </div>
          <div className="contact">
            {c.address && <div>{c.address}</div>}
            {(c.phone || c.email) && <div>{[c.phone && `Phone: ${c.phone}`, c.email].filter(Boolean).join("  ·  ")}</div>}
            {c.website && <div>{c.website.replace(/^https?:\/\//, "")}</div>}
          </div>
        </div>
        <div className="invmeta">
          <div className="title">INVOICE</div>
          <table className="meta">
            <tbody>
              <tr>
                <th>Invoice no</th>
                <td>
                  <b>{inv.invoiceNo}</b>
                </td>
              </tr>
              <tr>
                <th>Order date</th>
                <td>{dateTime(inv.orderedAt)}</td>
              </tr>
              <tr>
                <th>Delivery date</th>
                <td>{inv.dispatchedAt ? date(inv.dispatchedAt) : "—"}</td>
              </tr>
              <tr>
                <th>Payment</th>
                <td>
                  <span className="pay">{PAY[inv.paymentStatus] ?? inv.paymentStatus}</span>
                </td>
              </tr>
            </tbody>
          </table>
          {(inv.status === "CANCELLED" || inv.status === "RETURNED") && <div className="void">{inv.status}</div>}
        </div>
      </header>

      <section className="row2">
        <div className="box deliv">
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
                <td>
                  {inv.customer.name} · {inv.customer.phone}
                </td>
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
                  <th>Delivery man</th>
                  <td>
                    {inv.deliveryMan.name} · {inv.deliveryMan.phone}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Codes link={link} />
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
              <td className="l">{l.name}</td>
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

      <section className="bottom">
        <div className="left">
          <div className="box amount">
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
                {t.round !== 0 && (
                  <tr>
                    <th>Round</th>
                    <td>
                      {t.round > 0 ? "+ " : "− "}
                      {money(Math.abs(t.round))}
                    </td>
                  </tr>
                )}
                <tr className="pay">
                  <th>Net payable</th>
                  <td>৳ {money(t.payable)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {due !== 0 && (
            <div className="due">
              <span>{due > 0 ? "Previous due" : "Advance paid"}</span>
              <b>৳ {money(Math.abs(due))}</b>
            </div>
          )}
        </div>
        <div className="right">
          <div className="sign">
            <div className="signline" />
            Received by
          </div>
          <div className="sign">
            <div className="signline" />
            For {c.name}
          </div>
        </div>
      </section>

      <footer className="foot">
        <span>Thank you for your order.</span>
        <span>Printed {dateTime(data.printedAt)}</span>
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
.print-root { color: #000; font-family: Arial, Helvetica, sans-serif; line-height: 1.3; padding-bottom: 2em; }
.print-root .toolbar { position: sticky; top: 0; z-index: 5; display: flex; gap: .6em; align-items: center; padding: .7em 1em; background: #fff; border-bottom: 1px solid #ddd; font-size: 11pt; }
.print-root .toolbar .grow { flex: 1; }
.print-root .toolbar button { border: 1px solid #0F9D8F; color: #0F9D8F; background: #fff; border-radius: .4em; padding: .3em .8em; cursor: pointer; font-weight: 600; }
.print-root .toolbar button.primary { background: #0F9D8F; color: #fff; }
.print-root .toolbar button:disabled { opacity: .4; cursor: default; }
.print-root .toolbar .pct { min-width: 3em; text-align: center; }
.print-root .err { margin: 1.5em auto; max-width: 40em; color: #b91c1c; background: #fef2f2; padding: .8em 1em; border-radius: .4em; font-size: 11pt; }
.print-root .wait { text-align: center; margin-top: 3em; font-size: 11pt; color: #555; }
/* the invoice itself: black on white only */
.sheet { background: #fff; color: #000; width: 148mm; max-width: 100%; min-height: 210mm; margin: 1.2em auto; padding: 8mm 7mm; box-sizing: border-box; box-shadow: 0 .2em 1em rgba(0,0,0,.12); display: flex; flex-direction: column; }
.sheet .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1em; padding-bottom: .5em; border-bottom: 2px solid #000; }
.sheet .brandrow { display: flex; align-items: center; gap: .5em; }
.sheet .logo { height: 2.6em; width: auto; filter: grayscale(1) contrast(1.4); }
.sheet .company { font-size: 1.6em; font-weight: 800; letter-spacing: .02em; }
.sheet .contact { margin-top: .25em; font-size: .82em; line-height: 1.35; }
.sheet .invmeta { text-align: right; }
.sheet .invmeta .title { font-size: 1.45em; font-weight: 800; letter-spacing: .25em; margin-bottom: .15em; }
.sheet table.meta { border-collapse: collapse; margin-left: auto; font-size: .88em; }
.sheet table.meta th { text-align: left; font-weight: 400; padding: .05em .7em .05em 0; white-space: nowrap; }
.sheet table.meta td { text-align: right; white-space: nowrap; padding: .05em 0; }
.sheet .pay { border: 1px solid #000; padding: 0 .35em; font-weight: 700; font-size: .9em; letter-spacing: .05em; }
.sheet .void { margin-top: .3em; border: 2px solid #000; font-weight: 800; padding: 0 .5em; display: inline-block; letter-spacing: .12em; }
.sheet .row2 { display: flex; gap: .7em; align-items: stretch; margin: .6em 0; }
.sheet .box { border: 1px solid #000; padding: .35em .5em; min-width: 0; }
.sheet .deliv { flex: 1; }
.sheet .boxhead { font-weight: 700; font-size: .78em; text-transform: uppercase; letter-spacing: .1em; border-bottom: 1px solid #000; padding-bottom: .15em; margin-bottom: .25em; }
.sheet table.kv { width: 100%; border-collapse: collapse; }
.sheet table.kv th { text-align: left; font-weight: 400; padding: .07em .6em .07em 0; white-space: nowrap; vertical-align: top; width: 1%; }
.sheet table.kv td { padding: .07em 0; vertical-align: top; overflow-wrap: anywhere; }
.sheet .codes { display: flex; align-items: center; gap: .45em; border: 1px solid #000; padding: .4em; }
.sheet .codecol { display: flex; flex-direction: column; align-items: center; gap: .2em; }
.sheet .codes .bar { width: 12em; height: 2.4em; display: block; }
.sheet .scan { font-size: .7em; white-space: nowrap; }
.sheet .codes .qr { width: 3.6em; height: 3.6em; flex: none; display: block; }
.sheet .codes .qr svg { width: 100%; height: 100%; display: block; }
.sheet table.items { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.sheet table.items th, .sheet table.items td { border: 1px solid #000; padding: .25em .35em; text-align: right; }
.sheet table.items thead th { font-size: .88em; white-space: nowrap; font-weight: 700; border-bottom: 2px solid #000; }
.sheet table.items .l { text-align: left; }
.sheet table.items .c { text-align: center; }
.sheet table.items td.l { overflow-wrap: anywhere; }
.sheet table.items tr { break-inside: avoid; }
.sheet table.items tr.total td { font-weight: 700; border-top: 2px solid #000; }
.sheet .bottom { display: flex; gap: 1em; margin-top: .7em; break-inside: avoid; align-items: stretch; }
.sheet .bottom .left { width: 55%; display: flex; flex-direction: column; gap: .5em; }
.sheet .bottom .right { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; gap: 1.6em; padding-bottom: .2em; }
.sheet table.sum th { width: auto; }
.sheet table.sum td { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.sheet table.sum tr.line th, .sheet table.sum tr.line td { border-top: 1px solid #000; padding-top: .2em; }
.sheet table.sum tr.pay th, .sheet table.sum tr.pay td { border-top: 2px solid #000; padding-top: .25em; font-weight: 800; font-size: 1.15em; }
.sheet .due { display: flex; justify-content: space-between; align-items: center; border: 2px solid #000; padding: .4em .55em; font-size: 1.15em; font-weight: 700; }
.sheet .due b { font-size: 1.1em; }
.sheet .sign { text-align: center; font-size: .85em; }
.sheet .signline { border-top: 1px solid #000; margin-bottom: .2em; }
.sheet .foot { display: flex; justify-content: space-between; margin-top: auto; padding-top: .8em; font-size: .78em; }
@media print {
  html, body { background: #fff; }
  .no-print { display: none !important; }
  .print-root { padding: 0; }
  .sheet { width: auto; max-width: none; min-height: 0; margin: 0; padding: 0; box-shadow: none; break-after: page; display: block; }
  .sheet:last-child { break-after: auto; }
  .sheet .foot { margin-top: .8em; }
}
`;
