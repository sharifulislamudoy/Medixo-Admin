"use client";
// Free map (OpenStreetMap tiles + Leaflet): shop pins, delivery men, lines to the next stop, a draggable pin.
// Tiles: NEXT_PUBLIC_MAP_TILE_URL if set (another provider or our own server), otherwise OpenStreetMap's.
// OpenStreetMap's own tile server is fine for a small team; a busy app should use its own provider.
import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  kind: "shop" | "shop-active" | "rider" | "rider-stale" | "me" | "target";
  label?: string;
  /** small text shown when the marker is tapped */
  popup?: string;
  /** accuracy circle in metres */
  accuracy?: number | null;
};
export type MapLine = { from: { lat: number; lng: number }; to: { lat: number; lng: number }; dashed?: boolean };

type Props = {
  markers?: MapMarker[];
  lines?: MapLine[];
  /** a pin the user can drag (or place by tapping the map) */
  pin?: { lat: number; lng: number } | null;
  onPinMove?: (lat: number, lng: number) => void;
  /** tap on the map places the pin there */
  tapToPlace?: boolean;
  onMarkerClick?: (id: string) => void;
  /** fit all markers (and the pin) in view when they change; false keeps the user's own zoom */
  fit?: boolean;
  /** centre here (e.g. a selected marker) */
  focus?: { lat: number; lng: number; zoom?: number } | null;
  className?: string;
};

const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
/** Dhaka, when there is nothing to show yet */
const DEFAULT_CENTER: [number, number] = [23.7808, 90.4093];

const COLORS: Record<MapMarker["kind"], string> = {
  shop: "#64748b",
  "shop-active": "#0F9D8F",
  rider: "#156A98",
  "rider-stale": "#94a3b8",
  me: "#2563eb",
  target: "#dc2626",
};

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function icon(L: typeof Leaflet, m: MapMarker) {
  const c = COLORS[m.kind];
  const label = m.label ? `<span style="position:absolute;left:50%;top:100%;transform:translate(-50%,2px);white-space:nowrap;background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:0 5px;font:600 11px system-ui;color:#0f172a;box-shadow:0 1px 2px rgba(0,0,0,.15)">${esc(m.label)}</span>` : "";
  if (m.kind === "rider" || m.kind === "rider-stale" || m.kind === "me") {
    const ring = m.kind === "rider-stale" ? "" : `box-shadow:0 0 0 6px ${c}33;`;
    return L.divIcon({
      className: "",
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      html: `<div style="position:relative;width:18px;height:18px;border-radius:50%;background:${c};border:3px solid #fff;${ring}">${label}</div>`,
    });
  }
  // a pin
  return L.divIcon({
    className: "",
    iconSize: [26, 34],
    iconAnchor: [13, 33],
    html: `<div style="position:relative;width:26px;height:34px"><svg width="26" height="34" viewBox="0 0 26 34"><path d="M13 33s11-11.5 11-20A11 11 0 0 0 2 13c0 8.5 11 20 11 20z" fill="${c}" stroke="#fff" stroke-width="2"/><circle cx="13" cy="13" r="4.5" fill="#fff"/></svg>${label}</div>`,
  });
}

export default function MapView({ markers = [], lines = [], pin = null, onPinMove, tapToPlace, onMarkerClick, fit = true, focus = null, className = "h-72" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const pinMarker = useRef<Leaflet.Marker | null>(null);
  const fitted = useRef("");
  // latest callbacks without re-creating the map
  const cb = useRef({ onPinMove, onMarkerClick, tapToPlace });
  cb.current = { onPinMove, onMarkerClick, tapToPlace };

  // create the map once
  useEffect(() => {
    let gone = false;
    (async () => {
      const lib = (await import("leaflet")).default;
      if (gone || !box.current || map.current) return;
      L.current = lib;
      const m = lib.map(box.current, { zoomControl: true, attributionControl: true }).setView(DEFAULT_CENTER, 12);
      lib.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
      layer.current = lib.layerGroup().addTo(m);
      m.on("click", (e: Leaflet.LeafletMouseEvent) => {
        if (cb.current.tapToPlace && cb.current.onPinMove) cb.current.onPinMove(e.latlng.lat, e.latlng.lng);
      });
      map.current = m;
      // the container can change size (drawers, tabs): keep tiles filled
      const ro = new ResizeObserver(() => m.invalidateSize());
      ro.observe(box.current);
      (m as unknown as { _ro?: ResizeObserver })._ro = ro;
      draw();
    })();
    return () => {
      gone = true;
      const m = map.current as unknown as (Leaflet.Map & { _ro?: ResizeObserver }) | null;
      m?._ro?.disconnect();
      m?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const lib = L.current;
    const m = map.current;
    if (!lib || !m || !layer.current) return;
    layer.current.clearLayers();
    for (const ln of lines) {
      lib.polyline([[ln.from.lat, ln.from.lng], [ln.to.lat, ln.to.lng]], { color: "#156A98", weight: 3, opacity: 0.8, dashArray: ln.dashed ? "6 6" : undefined }).addTo(layer.current);
    }
    for (const mk of markers) {
      if (mk.accuracy && mk.accuracy > 15) lib.circle([mk.lat, mk.lng], { radius: mk.accuracy, color: COLORS[mk.kind], weight: 1, fillOpacity: 0.08 }).addTo(layer.current);
      const marker = lib.marker([mk.lat, mk.lng], { icon: icon(lib, mk), zIndexOffset: mk.kind.startsWith("rider") || mk.kind === "me" ? 1000 : mk.kind === "target" ? 500 : 0 }).addTo(layer.current);
      if (mk.popup) marker.bindPopup(mk.popup);
      marker.on("click", () => cb.current.onMarkerClick?.(mk.id));
    }
    // the draggable pin
    if (pin) {
      if (!pinMarker.current) {
        pinMarker.current = lib.marker([pin.lat, pin.lng], { draggable: !!onPinMove, icon: icon(lib, { id: "pin", lat: pin.lat, lng: pin.lng, kind: "target" }), zIndexOffset: 2000 }).addTo(m);
        pinMarker.current.on("dragend", () => {
          const p = pinMarker.current!.getLatLng();
          cb.current.onPinMove?.(p.lat, p.lng);
        });
      } else pinMarker.current.setLatLng([pin.lat, pin.lng]);
    } else if (pinMarker.current) {
      pinMarker.current.remove();
      pinMarker.current = null;
    }
    // fit to what is shown, once per new set of points
    if (fit) {
      const pts: [number, number][] = markers.map((x) => [x.lat, x.lng]);
      if (pin) pts.push([pin.lat, pin.lng]);
      const key = pts.map((p) => p.join(",")).sort().join("|");
      if (key && key !== fitted.current) {
        fitted.current = key;
        if (pts.length === 1) m.setView(pts[0], Math.max(m.getZoom(), 16));
        else m.fitBounds(lib.latLngBounds(pts), { padding: [40, 40], maxZoom: 17 });
      }
    }
  }

  useEffect(draw); // redraw on every change of the inputs (cheap: a few dozen markers)

  useEffect(() => {
    if (focus && map.current) map.current.setView([focus.lat, focus.lng], focus.zoom ?? Math.max(map.current.getZoom(), 16));
  }, [focus]);

  return <div ref={box} className={`relative z-0 w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-100 ${className}`} />;
}
