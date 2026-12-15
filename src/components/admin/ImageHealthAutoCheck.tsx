"use client";
// Runs while an admin has the dashboard open: re-checks product photos that were not checked for 24 hours,
// a batch at a time, quietly. So broken image links are found without anyone checking by hand.
import { useEffect } from "react";

let running = false;

export async function runImageChecks(onProgress?: (remaining: number, checked: number) => void) {
  if (running) return;
  running = true;
  let checked = 0;
  try {
    for (let i = 0; i < 200; i++) {
      const r = await fetch("/api/admin/images/check-next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 100 }),
      });
      if (!r.ok) break;
      const d = await r.json();
      checked += d.checked;
      onProgress?.(d.remaining, checked);
      if (!d.checked || d.remaining === 0) break;
    }
  } finally {
    running = false;
  }
}

export default function ImageHealthAutoCheck() {
  useEffect(() => {
    // at most once per browser tab every 6 hours
    const key = "medixo:image-check";
    const last = Number(sessionStorage.getItem(key) || 0);
    if (Date.now() - last < 6 * 3600 * 1000) return;
    sessionStorage.setItem(key, String(Date.now()));
    const t = setTimeout(() => void runImageChecks(), 5000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
