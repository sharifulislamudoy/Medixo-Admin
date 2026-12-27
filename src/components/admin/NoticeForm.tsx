"use client";
// Write or edit a special notice for customers
import { useState } from "react";
import toast from "react-hot-toast";
import { sentText } from "@/lib/sent";

export type Notice = { id: string; title: string; message: string; isVisible: boolean; endsAt: string | null; createdAt: string };

/** endsAt is the start of the day after the last day → last day as YYYY-MM-DD in Dhaka */
export const lastDay = (endsAt: string) => new Date(new Date(endsAt).getTime() - 1 + 6 * 3600e3).toISOString().slice(0, 10);

const input = "w-full rounded-lg border border-gray-300 px-4 py-2 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]";

export default function NoticeForm({ notice, onDone }: { notice: Notice | null; onDone: () => void }) {
  const [title, setTitle] = useState(notice?.title ?? "");
  const [message, setMessage] = useState(notice?.message ?? "");
  const [until, setUntil] = useState(notice?.endsAt ? lastDay(notice.endsAt) : "");
  const [isVisible, setIsVisible] = useState(notice?.isVisible ?? true);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch(notice ? `/api/admin/notices/${notice.id}` : "/api/admin/notices", {
        method: notice ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message, isVisible, lastDay: until || null }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return void toast.error(d.message || "Could not save the notice");
      toast.success(sentText(notice ? "Notice saved" : isVisible ? "Notice published" : "Notice saved, hidden", d.phones));
      onDone();
    } catch {
      toast.error("Could not save the notice");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <h2 className="text-2xl font-bold text-gray-800">{notice ? "Edit notice" : "Write a notice"}</h2>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">Title *</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">Notice *</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={5} required className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">Last day to show</span>
        <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={input} />
        <span className="mt-1 block text-xs text-gray-500">Leave empty to show it until you hide it.</span>
      </label>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={isVisible} onChange={() => setIsVisible(!isVisible)} className="mt-0.5 h-5 w-5 rounded text-[#0F9D8F]" />
        <span className="text-sm text-gray-700">
          Show to customers
          <span className="block text-xs text-gray-500">All customers get a notification the first time it is shown.</span>
        </span>
      </label>
      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] py-3 font-medium text-white shadow-md hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Saving..." : notice ? "Save notice" : isVisible ? "Publish notice" : "Save hidden"}
      </button>
    </form>
  );
}
