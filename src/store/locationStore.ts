import { create } from "zustand";
import * as Location from "expo-location";
import { reportError } from "@/services/errors";
import { storage, StorageKeys } from "@/services/storage";
import type { GeoPointLite } from "@/types/models";
import { roundPoint } from "@/utils/geo";

/** Central Athens: where the city opens while we don't know where you are. */
const FALLBACK: GeoPointLite = { latitude: 37.9755, longitude: 23.7348 };

interface LocationState {
  coords: GeoPointLite;
  /**
   * Whether `coords` is where this person is, now or last time. When false it
   * is central Athens: say so, and show no distances.
   */
  precise: boolean;
  permission: "unknown" | "granted" | "denied";
  /** Reads what was saved. Call once storage has loaded. */
  load: () => void;
  /** Updates the position if location is already allowed. Never asks. */
  refresh: () => Promise<void>;
  /** Asks for permission. Only after the user taps something about distance. */
  request: () => Promise<boolean>;
  forget: () => void;
}

const LAST_KNOWN_MAX_AGE = 30 * 60_000;

export const useLocationStore = create<LocationState>((set) => {
  const found = ({ coords }: Location.LocationObject) => {
    set({
      coords: { latitude: coords.latitude, longitude: coords.longitude },
      precise: true,
    });
    // Storage isn't encrypted, so it only gets the neighbourhood.
    storage.setObject(StorageKeys.locationCache, roundPoint(coords));
  };

  const locate = async ({ status }: Location.PermissionResponse): Promise<boolean> => {
    if (status !== "granted") {
      set({ permission: status === "denied" ? "denied" : "unknown" });
      return false;
    }
    set({ permission: "granted" });
    const last = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE });
    if (last) found(last);
    found(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return true;
  };

  const attempt = async (ask: () => Promise<Location.PermissionResponse>) => {
    try {
      return await locate(await ask());
    } catch (e) {
      // Location is off, or no fix yet. What we had stays.
      reportError(e, "getting location");
      return false;
    }
  };

  return {
    coords: FALLBACK,
    precise: false,
    permission: "unknown",
    load: () => {
      const saved = storage.getObject<GeoPointLite>(StorageKeys.locationCache);
      if (saved) set({ coords: saved, precise: true });
    },
    refresh: async () => {
      await attempt(() => Location.getForegroundPermissionsAsync());
    },
    request: () => attempt(() => Location.requestForegroundPermissionsAsync()),
    forget: () => {
      storage.delete(StorageKeys.locationCache);
      set({ coords: FALLBACK, precise: false });
    },
  };
});
