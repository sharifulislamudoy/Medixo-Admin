// Small helpers for locations on the phone.

/** Straight-line distance in metres (roads are longer). */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** 850 m, 3.4 km */
export function showDistance(m: number | null | undefined) {
  if (m == null) return "";
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

/**
 * Opens Google Maps (app on the phone, or the website) with directions to the shop. Free: no API key.
 * Without a pin, it searches the written address instead.
 */
export function directionsUrl(to: { lat: number; lng: number } | null, address?: string | null) {
  if (to) return `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}&travelmode=driving`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || "")}`;
}

export type Fix = { lat: number; lng: number; accuracy: number };

/** One GPS reading (high accuracy). Errors in plain words. */
export function currentPosition(timeoutMs = 20000): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("This phone or browser cannot share its location."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? "Location is blocked. Allow location for this site in the browser settings, then try again."
              : e.code === e.TIMEOUT
                ? "Could not get a GPS fix in time. Go near a door or window and try again."
                : "Could not read the location. Turn on GPS (Location) and try again.",
          ),
        ),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
