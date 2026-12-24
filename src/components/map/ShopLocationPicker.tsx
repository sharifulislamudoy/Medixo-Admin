"use client";
// Pick a shop's location: "I'm at the shop" takes the phone's GPS; the pin can then be dragged to the door,
// or placed by tapping the map. Used at customer sign-up and by the admin.
import { useState } from "react";
import dynamic from "next/dynamic";
import { LocateFixed, Trash2 } from "lucide-react";
import { currentPosition } from "./geo";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-gray-100" /> });

export type PickedLocation = { lat: number; lng: number; accuracy: number | null };

export default function ShopLocationPicker({
  value,
  onChange,
  hint = "Stand inside the shop and tap the button. Delivery men use this pin to find the shop.",
  className = "h-64",
}: {
  value: PickedLocation | null;
  onChange: (v: PickedLocation | null) => void;
  hint?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const useGps = async () => {
    setBusy(true);
    setError("");
    try {
      const f = await currentPosition();
      onChange({ lat: f.lat, lng: f.lng, accuracy: f.accuracy });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={useGps} disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D8F] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
          <LocateFixed size={16} /> {busy ? "Reading GPS…" : value ? "Take my location again" : "I'm at the shop: use my location"}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-gray-500 hover:text-red-600">
            <Trash2 size={15} /> Remove
          </button>
        )}
      </div>
      {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {value ? (
        <>
          <MapView
            className={className}
            pin={{ lat: value.lat, lng: value.lng }}
            onPinMove={(lat, lng) => onChange({ lat, lng, accuracy: null })}
            tapToPlace
            markers={value.accuracy ? [{ id: "acc", lat: value.lat, lng: value.lng, kind: "shop", accuracy: value.accuracy }] : []}
          />
          <p className="text-xs text-gray-500">
            {value.accuracy != null ? `GPS accurate to about ${value.accuracy} m. ` : "Placed by hand. "}
            Drag the red pin (or tap the map) to put it exactly on the shop&apos;s door.
            {value.accuracy != null && value.accuracy > 50 && <span className="text-amber-700"> GPS is rough: go near a door or window and take it again.</span>}
          </p>
        </>
      ) : (
        <p className="text-xs text-gray-500">{hint}</p>
      )}
    </div>
  );
}
