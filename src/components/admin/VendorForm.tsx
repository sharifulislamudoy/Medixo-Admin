"use client";
// Add / edit a supplier: contact, supplier-link e-mail, and how we pay them
// (bank transfer: bank, branch, account name & number, routing number; or bKash / Nagad / Rocket / Upay).
import { FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { Building2, Landmark, Smartphone, StickyNote, User } from "lucide-react";
import PhoneInput from "@/components/PhoneInput";

export type Vendor = {
  id: string;
  name: string;
  shopName: string | null;
  phone: string | null;
  email: string | null;
  bidEmail: string | null;
  address: string | null;
  bankName: string | null;
  bankBranch: string | null;
  accountName: string | null;
  accountNumber: string | null;
  routingNumber: string | null;
  mobileBankingType: string | null;
  mobileBankingNumber: string | null;
  notes: string | null;
};

// common banks in Bangladesh (free text is allowed too)
const BANKS = [
  "Dutch-Bangla Bank", "BRAC Bank", "Islami Bank Bangladesh", "Sonali Bank", "Janata Bank", "Agrani Bank", "Rupali Bank",
  "Eastern Bank", "City Bank", "Prime Bank", "Pubali Bank", "Uttara Bank", "Mutual Trust Bank", "Bank Asia", "AB Bank",
  "IFIC Bank", "Dhaka Bank", "Southeast Bank", "One Bank", "Trust Bank", "Jamuna Bank", "Mercantile Bank", "NCC Bank",
  "Standard Chartered", "Social Islami Bank", "Al-Arafah Islami Bank", "First Security Islami Bank", "Exim Bank",
  "Shahjalal Islami Bank", "Premier Bank", "United Commercial Bank (UCB)", "Bangladesh Krishi Bank",
];

const input =
  "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]/20";
const label = "block text-sm font-medium text-gray-700";

function Section({ icon: Icon, title, hint, children }: { icon: typeof User; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-gray-200 p-4">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold text-gray-800">
        <Icon size={15} className="text-[#0F9D8F]" /> {title}
      </legend>
      {hint && <p className="-mt-1 mb-3 text-xs text-gray-500">{hint}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function VendorForm({ vendor, onSaved, onCancel }: { vendor?: Vendor | null; onSaved: (v: Vendor) => void; onCancel?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mb, setMb] = useState(vendor?.mobileBankingType ?? "");
  const v = vendor;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(Array.from(new FormData(e.currentTarget), ([k, val]) => [k, String(val).trim()]));
    if (!data.mobileBankingType) data.mobileBankingNumber = ""; // service "None" clears the number too
    setBusy(true);
    setError("");
    try {
      const r = await fetch(v ? `/api/admin/vendors/${v.id}/profile` : "/api/admin/vendors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || d.error || "Could not save");
      toast.success(v ? "Supplier saved" : "Supplier added");
      onSaved(d as Vendor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Section icon={User} title="Supplier">
        <label className={label}>
          Name *
          <input name="name" required defaultValue={v?.name ?? ""} className={input} placeholder="e.g. Karim Uddin" />
        </label>
        <label className={label}>
          Shop / company
          <input name="shopName" defaultValue={v?.shopName ?? ""} className={input} placeholder="e.g. Karim Medicine Store" />
        </label>
        <label className={label}>
          Phone
          <PhoneInput name="phone" autoComplete="off" defaultValue={v?.phone ?? ""} className={input} />
        </label>
        <label className={label}>
          Email
          <input name="email" type="email" defaultValue={v?.email ?? ""} className={input} placeholder="name@example.com" />
        </label>
        <label className={label + " sm:col-span-2"}>
          Address
          <input name="address" defaultValue={v?.address ?? ""} className={input} placeholder="Mitford, Dhaka" />
        </label>
      </Section>

      <Section icon={Landmark} title="Bank transfer" hint="Used to pay this supplier by bank (BEFTN / NPSB). Copy button on the list gives all of it at once.">
        <label className={label}>
          Bank
          <input name="bankName" list="bd-banks" defaultValue={v?.bankName ?? ""} className={input} placeholder="Start typing… e.g. Dutch-Bangla Bank" />
          <datalist id="bd-banks">
            {BANKS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </label>
        <label className={label}>
          Branch
          <input name="bankBranch" defaultValue={v?.bankBranch ?? ""} className={input} placeholder="e.g. Mitford Branch" />
        </label>
        <label className={label}>
          Account holder name
          <input name="accountName" defaultValue={v?.accountName ?? ""} className={input} placeholder="Exactly as in the bank" />
        </label>
        <label className={label}>
          Account number
          <input name="accountNumber" inputMode="numeric" defaultValue={v?.accountNumber ?? ""} className={input + " font-mono"} placeholder="e.g. 1051100012345" />
        </label>
        <label className={label}>
          Routing number <span className="font-normal text-gray-400">(9 digits)</span>
          <input name="routingNumber" inputMode="numeric" maxLength={9} defaultValue={v?.routingNumber ?? ""} className={input + " font-mono"} placeholder="e.g. 090274786" />
        </label>
      </Section>

      <Section icon={Smartphone} title="Mobile banking" hint="Optional: for small payments.">
        <label className={label}>
          Service
          <select name="mobileBankingType" value={mb} onChange={(e) => setMb(e.target.value)} className={input}>
            <option value="">None</option>
            {["bKash", "Nagad", "Rocket", "Upay"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Number
          <PhoneInput name="mobileBankingNumber" autoComplete="off" disabled={!mb} required={!!mb} defaultValue={v?.mobileBankingNumber ?? ""} className={input + " disabled:bg-gray-50"} />
        </label>
      </Section>

      <Section icon={StickyNote} title="Notes">
        <label className={label + " sm:col-span-2"}>
          Anything to remember (payment day, contact person…)
          <textarea name="notes" rows={2} maxLength={1000} defaultValue={v?.notes ?? ""} className={input} />
        </label>
      </Section>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
        )}
        <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-5 py-2 text-sm font-medium text-white shadow-sm disabled:opacity-50">
          <Building2 size={16} /> {busy ? "Saving…" : v ? "Save supplier" : "Add supplier"}
        </button>
      </div>
    </form>
  );
}
