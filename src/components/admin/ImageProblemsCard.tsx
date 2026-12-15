"use client";
// Dashboard card: how many products have no real, working photo.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ImageOff } from "lucide-react";

export default function ImageProblemsCard() {
  const [d, setD] = useState<{ problems: number; counts: Record<string, number> } | null>(null);
  useEffect(() => {
    fetch("/api/admin/images?page=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setD)
      .catch(() => {});
  }, []);
  if (!d) return null;
  return (
    <Link
      href="/dashboard/admin/images"
      className={`mb-8 flex items-center gap-4 rounded-xl border p-5 shadow-sm transition hover:shadow ${
        d.problems ? "border-amber-300 bg-amber-50" : "border-green-200 bg-green-50"
      }`}
    >
      <div className={`rounded-lg p-3 ${d.problems ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"}`}>
        <ImageOff size={24} />
      </div>
      <div>
        <div className="font-semibold text-gray-800">
          {d.problems ? `${d.problems} products need a photo` : "All product photos are fine"}
        </div>
        <div className="text-sm text-gray-600">
          Broken link {d.counts.BROKEN ?? 0} · No image {d.counts.MISSING ?? 0} · Placeholder {d.counts.PLACEHOLDER ?? 0}
        </div>
      </div>
    </Link>
  );
}
