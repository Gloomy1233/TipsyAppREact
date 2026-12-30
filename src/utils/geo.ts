import type { ApproxLocation, GeoPointLite } from "@/types/models";

const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Haversine distance in kilometers. */
export function distanceKm(a: GeoPointLite, b: GeoPointLite): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** To about a kilometre: enough to find what's near, too little to find a home. */
export const roundPoint = (p: GeoPointLite): GeoPointLite => ({
  latitude: Math.round(p.latitude * 100) / 100,
  longitude: Math.round(p.longitude * 100) / 100,
});

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km)}km`;
}

/**
 * The public point of a hidden address: anywhere around the real one, so that
 * the circle tells the area and nothing more. `random` must be unpredictable
 * (src/services/random.ts), or the shift can be worked out and undone.
 */
export function approximateLocation(
  exact: GeoPointLite,
  areaLabel: string,
  random: () => number,
  radiusM = 600,
): ApproxLocation {
  const angle = random() * 2 * Math.PI;
  // The root spreads the points evenly over the circle.
  const dist = (Math.sqrt(random()) * radiusM * 0.8) / 111_320; // meters -> degrees
  return {
    latitude: exact.latitude + Math.sin(angle) * dist,
    longitude:
      exact.longitude +
      (Math.cos(angle) * dist) / Math.cos(toRad(exact.latitude)),
    radiusM,
    areaLabel,
  };
}

/**
 * Whether the public circle still holds the real point. If so, keep it: a new
 * random circle for every edit would give the address away, because their
 * average is the address.
 */
export const circleStillFits = (exact: GeoPointLite, approx: ApproxLocation): boolean =>
  distanceKm(exact, approx) * 1000 <= approx.radiusM * 0.9;

/** Simple geohash-free bounding box for Firestore range queries. */
export function boundingBox(center: GeoPointLite, radiusKm: number) {
  const latDelta = radiusKm / 111.32;
  const lonDelta =
    radiusKm / (111.32 * Math.cos(toRad(center.latitude)) || 1);
  return {
    minLat: center.latitude - latDelta,
    maxLat: center.latitude + latDelta,
    minLon: center.longitude - lonDelta,
    maxLon: center.longitude + lonDelta,
  };
}
