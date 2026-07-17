import type { GeoPointLite } from "@/types/models";

export interface AddressSuggestion {
  id: string;
  /** One-line label for the dropdown */
  label: string;
  address: string;
  city: string;
  postalCode: string;
  areaLabel: string;
  latitude: number;
  longitude: number;
}

type NominatimAddress = {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  suburb?: string;
  neighbourhood?: string;
  city_district?: string;
  quarter?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  postcode?: string;
  state?: string;
  country?: string;
};

type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
};

const USER_AGENT = "TipsyApp/1.0 (nightlife events; tipsy.mobile)";

const parseParts = (
  raw: NominatimResult,
): Omit<AddressSuggestion, "id" | "label"> => {
  const a = raw.address ?? {};
  const street = [a.road ?? a.pedestrian, a.house_number]
    .filter(Boolean)
    .join(" ");
  const areaLabel =
    a.suburb || a.neighbourhood || a.city_district || a.quarter || "";
  const city = a.city || a.town || a.village || a.municipality || "";
  return {
    address: street || raw.display_name.split(",")[0]?.trim() || "",
    city,
    postalCode: a.postcode ?? "",
    areaLabel,
    latitude: Number(raw.lat),
    longitude: Number(raw.lon),
  };
};

/** Forward search — Effod-style address suggestions via OpenStreetMap Nominatim. */
export async function searchAddresses(
  query: string,
  near?: GeoPointLite | null,
  signal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const params = new URLSearchParams({
    q,
    format: "json",
    addressdetails: "1",
    limit: "6",
  });
  if (near) {
    // Soft bias around the current pin without hard-bounding results.
    params.set("viewbox", [
      near.longitude - 0.35,
      near.latitude + 0.25,
      near.longitude + 0.35,
      near.latitude - 0.25,
    ].join(","));
  }

  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal,
    },
  );
  if (!res.ok) throw new Error("Address search failed");
  const data = (await res.json()) as NominatimResult[];
  return data.map((item) => {
    const parts = parseParts(item);
    return {
      id: String(item.place_id),
      label: item.display_name,
      ...parts,
    };
  });
}

/** Reverse geocode a map pin into editable address fields. */
export async function reverseGeocode(
  coords: GeoPointLite,
  signal?: AbortSignal,
): Promise<AddressSuggestion | null> {
  const params = new URLSearchParams({
    lat: String(coords.latitude),
    lon: String(coords.longitude),
    format: "json",
    addressdetails: "1",
  });
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?${params}`,
    {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal,
    },
  );
  if (!res.ok) return null;
  const item = (await res.json()) as NominatimResult & { error?: string };
  if (item.error || !item.lat) return null;
  const parts = parseParts(item);
  return {
    id: String(item.place_id ?? `${coords.latitude},${coords.longitude}`),
    label: item.display_name,
    ...parts,
  };
}
