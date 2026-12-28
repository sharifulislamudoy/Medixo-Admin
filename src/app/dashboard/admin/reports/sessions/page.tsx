"use client";
// Admin > Reports > Session analytics: who signs in, from how many devices, and when.
// One account works on one device at a time (admins excepted): a new sign-in signs the other device out.
// Flags point at accounts that may be shared, e.g. someone else watching our rates.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { Fragment, useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, Laptop, LogIn, MonitorSmartphone, ShieldAlert, Smartphone, Tablet, UserX } from "lucide-react";

type Row = {
  user: { id: string; name: string; shopName: string | null; phone: string; role: string };
  logins: number;
  failed: number;
  devices: number;
  ips: number;
  switches: number;
  signedOutByOtherDevice: number;
  lastLogin: { at: string; deviceType: string | null; os: string | null; browser: string | null; ip: string | null } | null;
  online: boolean;
  flags: string[];
};
type Summary = {
  days: number;
  totals: { accounts: number; logins: number; failed: number; unknownPhoneTries: number; flagged: number; signedOutByOtherDevice: number };
  rows: Row[];
};
type Event = {
  id: string;
  createdAt: string;
  phone: string;
  role: string;
  success: boolean;
  failReason: string | null;
  ip: string | null;
  device: string | null;
  deviceType: string | null;
  os: string | null;
  browser: string | null;
  endedAt: string | null;
  endReason: "LOGOUT" | "OTHER_DEVICE" | "PASSWORD_CHANGED" | null;
  user: { id: string; name: string; shopName: string | null } | null;
};

const ROLE: Record<string, string> = { SHOP_OWNER: "Customer", DELIVERY_BOY: "Delivery man", ADMIN: "Admin" };
const FLAG: Record<string, string> = {
  MANY_DEVICES: "3+ devices",
  DEVICE_HOPPING: "Keeps switching device",
  MANY_FAILED: "Many wrong passwords",
};
const END: Record<string, string> = { LOGOUT: "Signed out", OTHER_DEVICE: "Replaced by another device", PASSWORD_CHANGED: "Password changed" };
const when = (d: string) =>
  new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });
const sel = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F]";

function DeviceIcon({ type }: { type: string | null }) {
  const I = type === "MOBILE" ? Smartphone : type === "TABLET" ? Tablet : type === "DESKTOP" ? Laptop : MonitorSmartphone;
  return <I size={15} className="inline text-gray-500" />;
}
const deviceText = (e: { deviceType: string | null; os: string | null; browser: string | null }) =>
  [e.os, e.browser].filter(Boolean).join(" · ") || "Unknown device";

function Events({ userId, days, failedOnly }: { userId?: string; days: number; failedOnly?: boolean }) {
  const [list, setList] = useState<Event[] | null>(null);
  useEffect(() => {
    const q = new URLSearchParams({ days: String(days) });
    if (userId) q.set("userId", userId);
    if (failedOnly) q.set("failed", "1");
    fetch(`/api/admin/reports/sessions/events?${q}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setList)
      .catch(() => toast.error("Could not load sign-ins"));
  }, [userId, days, failedOnly]);
  if (!list) return <div className="h-20 animate-pulse rounded bg-gray-100" />;
  if (!list.length) return <p className="py-3 text-sm text-gray-500">No sign-ins in this period.</p>;
  return (
    <div className="overflow-x-auto">
      <ResponsiveTable className="w-full min-w-[720px] text-sm text-gray-800">
        <thead className="text-left text-xs uppercase text-gray-500">
          <tr>
            <th className="py-2 pr-3">When</th>
            {!userId && <th className="py-2 pr-3">Account</th>}
            <th className="py-2 pr-3">Result</th>
            <th className="py-2 pr-3">Device</th>
            <th className="py-2 pr-3">Device id</th>
            <th className="py-2 pr-3">IP</th>
            <th className="py-2">Session</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {list.map((e) => (
            <tr key={e.id}>
              <td className="whitespace-nowrap py-2 pr-3">{when(e.createdAt)}</td>
              {!userId && (
                <td className="py-2 pr-3">
                  {e.user ? (e.user.shopName || e.user.name) : <span className="text-gray-500">No account</span>}
                  <div className="text-xs text-gray-500">
                    {e.phone} · {ROLE[e.role] ?? e.role}
                  </div>
                </td>
              )}
              <td className="py-2 pr-3">
                {e.success ? (
                  <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Signed in</span>
                ) : (
                  <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                    {e.failReason === "NOT_APPROVED" ? "Not approved" : "Wrong password"}
                  </span>
                )}
              </td>
              <td className="py-2 pr-3">
                <DeviceIcon type={e.deviceType} /> {deviceText(e)}
              </td>
              <td className="py-2 pr-3 font-mono text-xs text-gray-600">{e.device ?? "—"}</td>
              <td className="py-2 pr-3 font-mono text-xs text-gray-600">{e.ip ?? "—"}</td>
              <td className="py-2 text-xs">
                {!e.success ? (
                  ""
                ) : e.endedAt ? (
                  <span className={e.endReason === "OTHER_DEVICE" ? "text-amber-700" : "text-gray-500"}>
                    {END[e.endReason ?? ""] ?? "Ended"} · {when(e.endedAt)}
                  </span>
                ) : (
                  <span className="text-gray-500">Open (or expired)</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </ResponsiveTable>
    </div>
  );
}

export default function SessionAnalytics() {
  const [days, setDays] = useState(30);
  const [role, setRole] = useState("SHOP_OWNER");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [data, setData] = useState<Summary | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<"accounts" | "recent" | "failed">("accounts");

  const load = useCallback(() => {
    setData(null);
    const p = new URLSearchParams({ days: String(days) });
    if (role) p.set("role", role);
    if (search) p.set("q", search);
    fetch(`/api/admin/reports/sessions?${p}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message);
        setData(d);
      })
      .catch((e) => toast.error(e?.message || "Could not load the report"));
  }, [days, role, search]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const rows = (data?.rows ?? []).filter((r) => !onlyFlagged || r.flags.length);
  const cards = data
    ? [
        { label: "Accounts signed in", value: data.totals.accounts, icon: LogIn, tone: "text-[#156A98]" },
        { label: "Sign-ins", value: data.totals.logins, icon: MonitorSmartphone, tone: "text-[#0F9D8F]" },
        { label: "Signed out by another device", value: data.totals.signedOutByOtherDevice, icon: UserX, tone: "text-amber-600" },
        { label: "Flagged accounts", value: data.totals.flagged, icon: ShieldAlert, tone: "text-red-600" },
        { label: "Wrong passwords", value: data.totals.failed, icon: AlertTriangle, tone: "text-gray-600" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Session analytics</h1>
        <p className="mt-1 text-sm text-gray-600">
          One account works on one device at a time (customers and delivery men). Signing in on a new device signs the old one out. Here you see who signs in, on how many devices, and when.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select className={sel} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={1}>Today (24 h)</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
        <select className={sel} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="SHOP_OWNER">Customers</option>
          <option value="DELIVERY_BOY">Delivery men</option>
          <option value="ADMIN">Admins</option>
          <option value="">Everyone</option>
        </select>
        <input className={`${sel} w-64`} placeholder="Search shop, name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" className="h-4 w-4 accent-[#0F9D8F]" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} />
          Flagged only
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {data
          ? cards.map((c) => (
              <div key={c.label} className="rounded-xl bg-white p-4 shadow">
                <c.icon size={18} className={c.tone} />
                <div className="mt-2 text-2xl font-bold text-gray-800">{c.value}</div>
                <div className="text-xs text-gray-500">{c.label}</div>
              </div>
            ))
          : Array.from({ length: 5 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-white" />)}
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {(
          [
            ["accounts", "By account"],
            ["recent", "All sign-ins"],
            ["failed", "Wrong passwords"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? "border-[#0F9D8F] text-[#0F9D8F]" : "border-transparent text-gray-500 hover:text-gray-700"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "accounts" && (
        <div className="overflow-x-auto rounded-xl bg-white shadow">
          <ResponsiveTable className="w-full min-w-[900px] text-sm text-gray-800">
            <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-3 py-3 text-center">Sign-ins</th>
                <th className="px-3 py-3 text-center">Devices</th>
                <th className="px-3 py-3 text-center">Switches</th>
                <th className="px-3 py-3 text-center">IPs</th>
                <th className="px-3 py-3 text-center">Wrong pw</th>
                <th className="px-3 py-3">Last sign-in</th>
                <th className="px-3 py-3">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!data && (
                <tr>
                  <td colSpan={8} className="p-6">
                    <div className="h-16 animate-pulse rounded bg-gray-100" />
                  </td>
                </tr>
              )}
              {data && !rows.length && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-gray-500">
                    {onlyFlagged ? "No flagged accounts. 👍" : "Nobody signed in during this period."}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <Fragment key={r.user.id}>
                  <tr className={`cursor-pointer hover:bg-gray-50 ${r.flags.length ? "bg-red-50/40" : ""}`} onClick={() => setOpen(open === r.user.id ? null : r.user.id)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${r.online ? "bg-emerald-500" : "bg-gray-300"}`} title={r.online ? "Signed in now" : "Not signed in"} />
                        <span className="font-medium text-gray-800">{r.user.shopName || r.user.name}</span>
                      </div>
                      <div className="pl-4 text-xs text-gray-500">
                        {r.user.shopName ? `${r.user.name} · ` : ""}
                        {r.user.phone} · {ROLE[r.user.role] ?? r.user.role}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center">{r.logins}</td>
                    <td className={`px-3 py-3 text-center font-semibold ${r.devices >= 3 ? "text-red-600" : "text-gray-800"}`}>{r.devices}</td>
                    <td className={`px-3 py-3 text-center ${r.switches >= 4 ? "font-semibold text-red-600" : ""}`}>{r.switches}</td>
                    <td className="px-3 py-3 text-center">{r.ips}</td>
                    <td className={`px-3 py-3 text-center ${r.failed >= 5 ? "font-semibold text-red-600" : ""}`}>{r.failed}</td>
                    <td className="px-3 py-3">
                      {r.lastLogin ? (
                        <>
                          {when(r.lastLogin.at)}
                          <div className="text-xs text-gray-500">
                            <DeviceIcon type={r.lastLogin.deviceType} /> {deviceText(r.lastLogin)}
                          </div>
                        </>
                      ) : (
                        <span className="text-gray-400">Only wrong passwords</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r.flags.map((f) => (
                          <span key={f} className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                            {FLAG[f] ?? f}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                  {open === r.user.id && (
                    <tr>
                      <td colSpan={8} className="bg-gray-50 px-4 pb-4">
                        <Events userId={r.user.id} days={data?.days ?? days} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}
      {tab === "recent" && (
        <div className="rounded-xl bg-white p-4 shadow">
          <Events days={days} />
        </div>
      )}
      {tab === "failed" && (
        <div className="rounded-xl bg-white p-4 shadow">
          <Events days={days} failedOnly />
        </div>
      )}

      <div className="rounded-xl bg-white p-4 text-sm text-gray-600 shadow">
        <b className="text-gray-800">How to read it</b>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>
            <b>Devices</b>: different phones / computers that signed in. <b>Switches</b>: sign-ins on a different device from the time before. A shop owner with one phone shows 1 device and 0 switches.
          </li>
          <li>Flags: 3 or more devices, 4 or more switches, or 5 or more wrong passwords in the period. A flagged shop may be sharing its password; change it in Users if needed (that signs it out everywhere).</li>
          <li>Click an account to see each sign-in. The green dot means it is signed in right now.</li>
          <li>Sign-ins before this report existed are not counted.</li>
        </ul>
      </div>
    </div>
  );
}
