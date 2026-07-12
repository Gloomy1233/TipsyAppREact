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

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km)}km`;
}

/**
 * Derives a stable "approximate" point for the hidden-address system.
 * Offsets the real point by a deterministic pseudo-random vector so the
 * privacy circle does not center on the actual venue.
 */
export function approximateLocation(
  exact: GeoPointLite,
  seed: string,
  areaLabel: string,
  radiusM = 600,
): ApproxLocation {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const angle = (Math.abs(hash) % 360) * (Math.PI / 180);
  const dist = (radiusM * 0.45) / 111_320; // meters -> degrees, keep inside circle
  return {
    latitude: exact.latitude + Math.sin(angle) * dist,
    longitude:
      exact.longitude +
      (Math.cos(angle) * dist) / Math.cos(toRad(exact.latitude)),
    radiusM,
    areaLabel,
  };
}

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
