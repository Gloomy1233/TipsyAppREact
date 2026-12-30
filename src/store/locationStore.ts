import { create } from "zustand";
import * as Location from "expo-location";
import { reportError } from "@/services/errors";
import { storage, StorageKeys } from "@/services/storage";
import type { GeoPointLite } from "@/types/models";

/** Central Athens — sensible default before the user grants location. */
const FALLBACK: GeoPointLite = { latitude: 37.9755, longitude: 23.7348 };

interface LocationState {
  coords: GeoPointLite;
  /** Whether coords are real (granted + fetched) or the fallback. */
  precise: boolean;
  permission: "unknown" | "granted" | "denied";
  request: () => Promise<void>;
}

export const useLocationStore = create<LocationState>((set) => ({
  coords: storage.getObject<GeoPointLite>(StorageKeys.locationCache) ?? FALLBACK,
  precise: false,
  permission: "unknown",

  request: async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        set({ permission: "denied" });
        return;
      }
      set({ permission: "granted" });
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        const coords = {
          latitude: last.coords.latitude,
          longitude: last.coords.longitude,
        };
        set({ coords, precise: true });
        storage.setObject(StorageKeys.locationCache, coords);
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
      set({ coords, precise: true });
      storage.setObject(StorageKeys.locationCache, coords);
    } catch (e) {
      // Keep fallback/cached coords — discovery still works.
      reportError(e, "getting location");
    }
  },
}));
