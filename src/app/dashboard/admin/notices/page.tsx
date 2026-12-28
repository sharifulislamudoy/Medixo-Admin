"use client";
// Special notices for customers: a bar on the customer site, the bell and their phones
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import NoticeForm, { lastDay, type Notice } from "@/components/admin/NoticeForm";
import { sentText } from "@/lib/sent";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

function status(n: Notice) {
  if (!n.isVisible) return { text: "Hidden", color: "bg-gray-100 text-gray-600" };
  if (n.endsAt && new Date(n.endsAt) <= new Date()) return { text: "Ended", color: "bg-amber-100 text-amber-800" };
  return { text: "Showing", color: "bg-emerald-100 text-emerald-800" };
}

export default function NoticesPage() {
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Notice | "new" | null>(null);
  const [toggling, setToggling] = useState<Notice | null>(null);
  const [deleting, setDeleting] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/notices", { cache: "no-store" });
      if (!r.ok) throw new Error("notices " + r.status);
      setNotices(await r.json());
      setFailed(false);
    } catch (e) {
      console.error(e);
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const send = async (path: string, init: RequestInit) => {
    setBusy(true);
    try {
      const r = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Could not save the change");
      await load();
      return d as { phones?: number | null };
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the change");
      return null;
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (n: Notice) => {
    const isVisible = !n.isVisible;
    const d = await send(`/api/admin/notices/${n.id}`, {
      method: "PUT",
      body: JSON.stringify({ title: n.title, message: n.message, lastDay: n.endsAt ? lastDay(n.endsAt) : null, isVisible }),
    });
    if (d) toast.success(isVisible ? sentText("Notice is showing", d.phones) : "Notice hidden");
    setToggling(null);
  };
  const remove = async (n: Notice) => {
    if (await send(`/api/admin/notices/${n.id}`, { method: "DELETE" })) toast.success("Notice deleted");
    setDeleting(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Notices</h1>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-6 py-2 text-white shadow-md hover:shadow-lg"
        >
          + Write a notice
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        {failed ? (
          <p className="py-12 text-center text-rose-600">Could not load the notices. Please refresh the page.</p>
        ) : !notices ? (
          <p className="py-12 text-center text-gray-500">Loading...</p>
        ) : notices.length === 0 ? (
          <p className="py-12 text-center text-gray-500">No notices yet.</p>
        ) : (
          <ResponsiveTable className="w-full">
            <thead className="border-b bg-gray-50">
              <tr>
                {["Notice", "Written", "Last day", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-sm font-medium uppercase text-gray-500">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {notices.map((n) => {
                const s = status(n);
                return (
                  <tr key={n.id} className="hover:bg-gray-50">
                    <td className="max-w-md px-4 py-4">
                      <p className="font-medium text-gray-900">{n.title}</p>
                      <p className="line-clamp-2 break-words text-sm text-gray-500">{n.message}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">{day(n.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">{n.endsAt ? day(lastDay(n.endsAt)) : "No end"}</td>
                    <td className="px-4 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${s.color}`}>{s.text}</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <button type="button" onClick={() => setToggling(n)} className="text-sm font-medium text-[#156A98] hover:underline">
                          {n.isVisible ? "Hide" : "Show"}
                        </button>
                        <button type="button" onClick={() => setEditing(n)} className="text-blue-600 hover:text-blue-800" aria-label="Edit">
                          <Pencil size={18} />
                        </button>
                        <button type="button" onClick={() => setDeleting(n)} className="text-red-600 hover:text-red-800" aria-label="Delete">
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </ResponsiveTable>
        )}
      </div>

      <Modal isOpen={!!editing} onClose={() => setEditing(null)}>
        {editing && (
          <NoticeForm
            notice={editing === "new" ? null : editing}
            onDone={() => {
              setEditing(null);
              void load();
            }}
          />
        )}
      </Modal>
      <Modal isOpen={!!toggling} onClose={() => setToggling(null)}>
        {toggling && (
          <Confirm
            title={toggling.isVisible ? "Hide this notice?" : "Show this notice?"}
            text={
              toggling.isVisible
                ? "Customers will no longer see it on the site or in their bell."
                : "Customers will see it on the site. If it was never shown before, they also get a notification."
            }
            action={toggling.isVisible ? "Hide" : "Show"}
            busy={busy}
            onCancel={() => setToggling(null)}
            onConfirm={() => toggle(toggling)}
          />
        )}
      </Modal>
      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)}>
        {deleting && (
          <Confirm
            title="Delete this notice?"
            text="It is removed from the site and from the customers' bell. This cannot be undone."
            action="Delete"
            danger
            busy={busy}
            onCancel={() => setDeleting(null)}
            onConfirm={() => remove(deleting)}
          />
        )}
      </Modal>
    </div>
  );
}

function Confirm(p: { title: string; text: string; action: string; danger?: boolean; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div>
      <h3 className="mb-4 text-lg font-medium text-gray-900">{p.title}</h3>
      <p className="text-sm text-gray-500">{p.text}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={p.onCancel} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
          Cancel
        </button>
        <button
          type="button"
          onClick={p.onConfirm}
          disabled={p.busy}
          className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${p.danger ? "bg-red-600 hover:bg-red-700" : "bg-gradient-to-r from-[#156A98] to-[#0F9D8F] hover:opacity-90"}`}
        >
          {p.action}
        </button>
      </div>
    </div>
  );
}
