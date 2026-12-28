"use client";
// Admin > Orders & delivery > Live map
//   delivery men (live while their app is open), each one's next shop and how far it is,
//   every shop with a pin (green = out for delivery now), and delivery men's "the shop is here" suggestions.
// Delivery men move on the map as soon as their phone sends a location (live updates through
// the Cloudflare worker); everything is also reloaded every 15 s (every 60 s while live).
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import toast from "react-hot-toast";
import { Bike, Check, MapPin, Navigation, RefreshCw, X } from "lucide-react";
import { directionsUrl, showDistance } from "@/components/map/geo";
import { useLive } from "@/lib/live";
import type { MapMarker, MapLine } from "@/components/map/MapView";

const MapView = dynamic(() => import("@/components/map/MapView"), { ssr: false, loading: () => <div className="h-[70vh] animate-pulse rounded-xl bg-gray-100" /> });

type Rider = {
  id: string; name: string; phone: string; route: string | null;
  location: { lat: number; lng: number; accuracy: number | null; at: string } | null;
  secondsAgo: number | null; live: boolean; stopsLeft: number; stopsWithoutPin: number;
  next: { orderId: string; invoiceNo: string; shopName: string; lat: number; lng: number; distanceM: number | null } | null;
};
type Shop = { id: string; name: string; shopName: string | null; phone: string; address: string; lat: number; lng: number; accuracy: number | null; route: string | null; outForDelivery: boolean };
type MapData = { shops: Shop[]; shopsWithoutPin: number; riders: Rider[]; pendingRequests: number };
type Req = {
  id: string; status: string; lat: number; lng: number; accuracy: number | null; note: string | null; createdAt: string;
  riderName: string | null; fromCurrentM: number | null;
  user: { id: string; shopName: string | null; name: string; address: string; shopLat: number | null; shopLng: number | null };
};

const ago = (s: number | null) => (s == null ? "never" : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function LiveMapPage() {
  const [data, setData] = useState<MapData | null>(null);
  const [reqs, setReqs] = useState<Req[]>([]);
  const [show, setShow] = useState<"all" | "out">("out");
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [reviewing, setReviewing] = useState<Req | null>(null);

  const load = useCallback(async () => {
    const [m, r] = await Promise.all([
      fetch("/api/admin/map", { cache: "no-store" }),
      fetch("/api/admin/location-requests?status=PENDING", { cache: "no-store" }),
    ]);
    if (m.ok) setData(await m.json());
    if (r.ok) setReqs(await r.json());
  }, []);
  // a delivery man sent a new location: move his marker now (next-stop distance comes with the next reload)
  const live = useLive("/api/admin/realtime-ticket", (event, payload) => {
    if (event === "connected") return void load();
    if (event !== "rider-location") return;
    const p = payload as { riderId: string; lat: number; lng: number; at: number };
    setData((d) =>
      d && {
        ...d,
        riders: d.riders.map((r) =>
          r.id === p.riderId
            ? { ...r, live: true, secondsAgo: 0, location: { lat: p.lat, lng: p.lng, accuracy: r.location?.accuracy ?? null, at: new Date(p.at).toISOString() } }
            : r,
        ),
      },
    );
  });
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), live ? 60000 : 15000);
    return () => clearInterval(t);
  }, [load, live]);

  const decide = async (id: string, action: "approve" | "reject") => {
    const r = await fetch(`/api/admin/location-requests/${id}/${action}`, { method: "POST" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.message || "Could not save");
    toast.success(action === "approve" ? "Pin moved" : "Rejected");
    setReviewing(null);
    void load();
  };

  const { markers, lines } = useMemo(() => {
    const mk: MapMarker[] = [];
    const ln: MapLine[] = [];
    if (reviewing) {
      // compare: where the pin is now vs where the delivery man says
      if (reviewing.user.shopLat != null && reviewing.user.shopLng != null)
        mk.push({ id: "now", lat: reviewing.user.shopLat, lng: reviewing.user.shopLng, kind: "shop", label: "Pin now" });
      mk.push({ id: "new", lat: reviewing.lat, lng: reviewing.lng, kind: "target", label: "Suggested", accuracy: reviewing.accuracy });
      return { markers: mk, lines: ln };
    }
    for (const s of data?.shops ?? []) {
      if (show === "out" && !s.outForDelivery) continue;
      mk.push({
        id: `s:${s.id}`, lat: s.lat, lng: s.lng, kind: s.outForDelivery ? "shop-active" : "shop",
        popup: `<b>${esc(s.shopName || s.name)}</b><br/>${esc(s.address)}<br/>${esc(s.phone)}${s.route ? ` · ${esc(s.route)}` : ""}<br/><a href="${directionsUrl(s)}" target="_blank" rel="noopener">Google Maps</a>`,
      });
    }
    for (const r of data?.riders ?? []) {
      if (!r.location) continue;
      mk.push({
        id: `r:${r.id}`, lat: r.location.lat, lng: r.location.lng, kind: r.live ? "rider" : "rider-stale",
        label: `${r.name} · ${r.live ? "live" : ago(r.secondsAgo)}`,
        popup: `<b>${esc(r.name)}</b> (${esc(r.route ?? "no route")})<br/>${r.stopsLeft} stop(s) left${r.next ? `<br/>Next: ${esc(r.next.shopName)}${r.next.distanceM != null ? ` · ${showDistance(r.next.distanceM)}` : ""}` : ""}`,
      });
      if (r.next) ln.push({ from: r.location, to: r.next, dashed: !r.live });
    }
    return { markers: mk, lines: ln };
  }, [data, show, reviewing]);

  return (
    <div className="space-y-4 text-gray-800">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Live map</h1>
          <p className="text-sm text-gray-500">Delivery men show here while their app is open. Lines go to each one&apos;s nearest waiting shop.</p>
        </div>
        <div className="flex gap-2">
          <select value={show} onChange={(e) => setShow(e.target.value as "all" | "out")} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black">
            <option value="out">Shops out for delivery now</option>
            <option value="all">All shops with a pin</option>
          </select>
          <button onClick={() => void load()} className="rounded-lg border border-gray-300 bg-white px-3 text-gray-600" aria-label="Refresh"><RefreshCw size={17} /></button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
        <div>
          {reviewing && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <span>Reviewing <b>{reviewing.user.shopName || reviewing.user.name}</b>: grey = pin now, red = suggested.</span>
              <span className="flex gap-2">
                <button onClick={() => decide(reviewing.id, "approve")} className="inline-flex items-center gap-1 rounded-lg bg-[#0F9D8F] px-3 py-1.5 font-semibold text-white"><Check size={15} /> Move pin here</button>
                <button onClick={() => decide(reviewing.id, "reject")} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5"><X size={15} /> Reject</button>
                <button onClick={() => setReviewing(null)} className="rounded-lg px-2 py-1.5 text-gray-600">Close</button>
              </span>
            </div>
          )}
          <MapView className="h-[70vh]" markers={markers} lines={lines} focus={focus} fit={!focus || !!reviewing} />
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-500">
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#156A98]" />Delivery man (live)</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-slate-400" />Not live (app closed)</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#0F9D8F]" />Shop out for delivery</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-slate-500" />Other shop</span>
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 flex items-center gap-1.5 font-semibold"><Bike size={17} /> Delivery men</h2>
            {!data ? (
              <div className="h-24 animate-pulse rounded bg-gray-100" />
            ) : !data.riders.length ? (
              <p className="text-sm text-gray-500">No approved delivery men.</p>
            ) : (
              <ul className="divide-y text-sm">
                {data.riders.map((r) => (
                  <li key={r.id} className="py-2.5">
                    <button className="w-full text-left" onClick={() => r.location && (setReviewing(null), setFocus({ lat: r.location.lat, lng: r.location.lng, zoom: 16 }))}>
                      <div className="flex items-center justify-between gap-2">
                        <b>{r.name}</b>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.live ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>
                          {r.live ? "Live" : r.location ? ago(r.secondsAgo) : "No location"}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">{r.route ?? "No route"} · {r.stopsLeft} stop(s) left{r.stopsWithoutPin ? ` · ${r.stopsWithoutPin} without pin` : ""}</div>
                      {r.next && (
                        <div className="mt-1 flex items-center gap-1 text-xs text-[#156A98]">
                          <Navigation size={12} /> Next: {r.next.shopName} #{r.next.invoiceNo}{r.next.distanceM != null ? ` · ${showDistance(r.next.distanceM)}` : ""}
                        </div>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 flex items-center gap-1.5 font-semibold"><MapPin size={17} /> Location suggestions {reqs.length > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs text-amber-800">{reqs.length}</span>}</h2>
            {!reqs.length ? (
              <p className="text-sm text-gray-500">None waiting. A delivery man can send “I&apos;m at this shop” from the order screen.</p>
            ) : (
              <ul className="divide-y text-sm">
                {reqs.map((q) => (
                  <li key={q.id} className="py-2.5">
                    <div className="font-medium">{q.user.shopName || q.user.name}</div>
                    <div className="text-xs text-gray-500">
                      by {q.riderName ?? "delivery man"} · {new Date(q.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                      {q.accuracy != null && ` · GPS ±${q.accuracy} m`}
                      {q.fromCurrentM != null ? ` · ${showDistance(q.fromCurrentM)} from the pin now` : " · shop has no pin yet"}
                    </div>
                    <div className="mt-1.5 flex gap-2">
                      <button onClick={() => (setFocus(null), setReviewing(q))} className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs">Review on map</button>
                      <button onClick={() => decide(q.id, "approve")} className="rounded-lg bg-[#0F9D8F] px-2.5 py-1 text-xs font-semibold text-white">Approve</button>
                      <button onClick={() => decide(q.id, "reject")} className="rounded-lg px-2.5 py-1 text-xs text-gray-600 hover:text-red-600">Reject</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!!data?.shopsWithoutPin && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              {data.shopsWithoutPin} approved shop(s) have no location yet. Open a shop in{" "}
              <Link href="/dashboard/admin/customers" className="font-semibold underline">Customers</Link> → Shop location to set it.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
