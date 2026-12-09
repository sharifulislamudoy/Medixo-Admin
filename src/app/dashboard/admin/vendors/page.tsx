"use client";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
type Vendor = {
  bidEmail: string | null;
  id: string;
  name: string;
  shopName: string | null;
  phone: string | null;
  email: string | null;
};
export default function Vendors() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch("/api/admin/vendors");
    if (!response.ok) throw new Error("Could not load vendors");
    setVendors((await response.json()).suppliers);
  }, []);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/vendors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok) throw new Error("Could not add vendor");
      form.reset();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="max-w-3xl space-y-6 text-slate-900">
      <h1 className="text-2xl font-bold">Purchase vendors</h1>
      <form
        onSubmit={save}
        className="grid gap-4 rounded-lg bg-white p-5 sm:grid-cols-2"
      >
        {(["name", "shopName", "phone", "email"] as const).map((key, i) => (
          <label key={key}>
            {["Vendor name", "Shop", "Phone", "Email"][i]}
            <input
              required={key === "name"}
              name={key}
              type={key === "email" ? "email" : "text"}
              className="mt-1 block w-full rounded border p-2"
            />
          </label>
        ))}
        <button disabled={busy} className="rounded bg-teal-700 p-2 text-white">
          Add vendor
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <table className="w-full bg-white text-left">
        <thead>
          <tr>
            {[
              "Vendor",
              "Shop",
              "Phone",
              "Email",
              "Supplier bidding",
              "Procurement account",
            ].map((k) => (
              <th className="p-2" key={k}>
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {vendors.map((v) => (
            <tr className="border-t" key={v.id}>
              {[v.name, v.shopName, v.phone, v.email].map((value, i) => (
                <td className="p-2" key={i}>
                  {value || "—"}
                </td>
              ))}
              <td>
                <button
                  className="underline text-teal-800"
                  onClick={async () => {
                    const email = prompt(
                      "Supplier verification email (leave empty to disable access)",
                      v.bidEmail || v.email || "",
                    );
                    if (email === null) return;
                    try {
                      const r = await fetch(
                        "/api/admin/vendors/" + v.id + "/bid-access",
                        {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ email: email.trim() || null }),
                        },
                      );
                      if (!r.ok)
                        throw new Error(
                          (await r.json()).message || "Update failed",
                        );
                      setError("");
                      await load();
                    } catch (e) {
                      setError(
                        e instanceof Error ? e.message : "Update failed",
                      );
                    }
                  }}
                >
                  {v.bidEmail || "Enable email access"}
                </button>
              </td>
              <td className="p-2">
                <Link
                  className="underline"
                  href={"/dashboard/admin/vendors/" + v.id}
                >
                  Profile and dues
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
