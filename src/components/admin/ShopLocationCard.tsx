"use client";
// Customer details → Shop location: see the pin, set or move it (GPS at the shop, drag, or tap the map),
// open it in Google Maps, and see every change (who, when, how far it moved).
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import { ExternalLink, MapPin, Pencil } from "lucide-react";
import ShopLocationPicker, { type PickedLocation } from "@/components/map/ShopLocationPicker";
import { directionsUrl, showDistance } from "@/components/map/geo";

type History = { id: string; lat: number; lng: number; accuracy: number | null; source: string; changedBy: string | null; note: string | null; createdAt: string; movedM: number | null };
type Data = { location: { lat: number; lng: number; accuracy: number | null; at: string } | null; history: History[] };

const SOURCE: Record<string, string> = { SIGNUP: "Customer at sign-up", ADMIN: "Admin", RIDER: "Delivery man (approved)" };
const when = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function ShopLocationCard({ userId, address }: { userId: string; address: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PickedLocation | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/customers/${userId}/location`, { cache: "no-store" });
    if (r.ok) setData(await r.json());
  }, [userId]);
  useEffect(() => void load(), [load]);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    const r = await fetch(`/api/admin/customers/${userId}/location`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    setSaving(false);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not save");
    toast.success("Shop location saved");
    setEditing(false);
    void load();
  };

  const loc = data?.location;
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-semibold text-gray-800"><MapPin size={17} className="text-[#0F9D8F]" /> Shop location</h3>
        {!editing && (
          <div className="flex gap-2">
            {loc && (
              <a href={directionsUrl(loc)} target="_blank" rel="noopener" className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                <ExternalLink size={14} /> Google Maps
              </a>
            )}
            <button onClick={() => { setDraft(loc ? { lat: loc.lat, lng: loc.lng, accuracy: loc.accuracy } : null); setEditing(true); }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F9D8F] px-3 py-1.5 text-sm font-semibold text-white">
              <Pencil size={14} /> {loc ? "Move pin" : "Set location"}
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <ShopLocationPicker value={draft} onChange={setDraft} hint="At the shop: tap the button. From the office: tap the map where the shop is (zoom in first)." />
          {!draft && (
            <button type="button" onClick={() => setDraft({ lat: 23.7808, lng: 90.4093, accuracy: null })} className="text-sm font-medium text-[#156A98] hover:underline">
              Not at the shop? Show the map and place the pin by hand
            </button>
          )}
          <div className="flex gap-2">
            <button onClick={save} disabled={!draft || saving} className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Saving…" : "Save location"}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancel</button>
          </div>
        </div>
      ) : !data ? (
        <div className="h-24 animate-pulse rounded-lg bg-gray-100" />
      ) : loc ? (
        <div className="space-y-1 text-sm text-gray-600">
          <ShopLocationPreview lat={loc.lat} lng={loc.lng} accuracy={loc.accuracy} />
          <p>
            {loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}
            {loc.accuracy != null && <> · GPS ±{loc.accuracy} m</>} · set {when(loc.at)}
          </p>
        </div>
      ) : (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          No location yet. Delivery men see only the address: “{address}”. Set it here, or a delivery man can send it from the shop for you to approve.
        </p>
      )}

      {!!data?.history.length && !editing && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-gray-600">Changes ({data.history.length})</summary>
          <ul className="mt-2 divide-y rounded-lg border text-gray-700">
            {data.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span>
                  <b>{SOURCE[h.source] ?? h.source}</b>
                  {h.changedBy && h.source !== "SIGNUP" ? ` · ${h.changedBy}` : ""}
                  {h.movedM != null ? ` · moved ${showDistance(h.movedM)}` : " · first pin"}
                  {h.note ? <span className="text-gray-500"> · {h.note}</span> : null}
                </span>
                <span className="text-xs text-gray-500">{when(h.createdAt)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const MapView = dynamic(() => import("@/components/map/MapView"), { ssr: false, loading: () => <div className="h-48 animate-pulse rounded-xl bg-gray-100" /> });
function ShopLocationPreview({ lat, lng, accuracy }: { lat: number; lng: number; accuracy: number | null }) {
  return <MapView className="h-48" markers={[{ id: "shop", lat, lng, kind: "shop-active", accuracy }]} />;
}
