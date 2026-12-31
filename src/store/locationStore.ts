import { create } from "zustand";
import * as Location from "expo-location";
import { reportError } from "@/services/errors";
import { storage, StorageKeys } from "@/services/storage";
import type { GeoPointLite } from "@/types/models";
import { roundPoint } from "@/utils/geo";
import { copy } from "@/copy";

/** Central Athens: where the city opens while we don't know where you are. */
const FALLBACK: GeoPointLite = { latitude: 37.9755, longitude: 23.7348 };

/** A city or an area someone picked instead of sharing where they are. */
export interface ChosenPlace extends GeoPointLite {
  name: string;
}

interface LocationState {
  coords: GeoPointLite;
  /**
   * Whether `coords` is where this person is, now or last time. When false it
   * is a place they picked, or central Athens: say so, and show no distances.
   */
  precise: boolean;
  /** Close enough to be an address. Android only tells Tipsy the neighbourhood, and an iPhone may too. */
  atTheDoor: boolean;
  place: ChosenPlace | null;
  permission: "unknown" | "granted" | "denied";
  /** Reads what was saved. Call once storage has loaded. */
  load: () => void;
  /** Updates the position if location is already allowed. Never asks. */
  refresh: () => Promise<void>;
  /** Asks for permission. Only after the user taps something about distance. */
  request: () => Promise<boolean>;
  choose: (place: ChosenPlace) => void;
  forget: () => void;
  /** Forgets, and doesn't look again until someone asks for it. */
  stop: () => void;
}

const LAST_KNOWN_MAX_AGE = 30 * 60_000;
/** Further off than this, a pin would stand at the wrong house. */
const DOOR_METRES = 100;

const PATIENCE = 8_000;

/**
 * Wi-Fi and phone masts know quickly, or never, as when Google's location
 * accuracy is off. Then the satellites have to say it.
 */
async function whereAmI(): Promise<Location.LocationObject> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), PATIENCE);
  });
  const quick = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
  const position = await Promise.race([quick, tooLong]);
  clearTimeout(timer);
  return position ?? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
}

export const useLocationStore = create<LocationState>((set, get) => {
  const found = ({ coords }: Location.LocationObject) => {
    set({
      coords: { latitude: coords.latitude, longitude: coords.longitude },
      precise: true,
      atTheDoor: coords.accuracy !== null && coords.accuracy <= DOOR_METRES,
      place: null,
    });
    storage.delete(StorageKeys.chosenPlace);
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
    found(await whereAmI());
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
    atTheDoor: false,
    place: null,
    permission: "unknown",
    load: () => {
      const place = storage.getObject<ChosenPlace>(StorageKeys.chosenPlace);
      if (place) return set({ coords: place, precise: false, place });
      const saved = storage.getObject<GeoPointLite>(StorageKeys.locationCache);
      if (saved) set({ coords: saved, precise: true });
    },
    refresh: async () => {
      // Someone planning a night in another city stays there.
      if (get().place || storage.getString(StorageKeys.locationOff)) return;
      await attempt(() => Location.getForegroundPermissionsAsync());
    },
    request: () => {
      storage.delete(StorageKeys.locationOff);
      return attempt(() => Location.requestForegroundPermissionsAsync());
    },
    choose: (place) => {
      set({ coords: place, precise: false, atTheDoor: false, place });
      storage.setObject(StorageKeys.chosenPlace, place);
    },
    forget: () => {
      storage.delete(StorageKeys.locationCache);
      storage.delete(StorageKeys.chosenPlace);
      storage.delete(StorageKeys.locationOff);
      set({ coords: FALLBACK, precise: false, atTheDoor: false, place: null });
    },
    stop: () => {
      get().forget();
      storage.set(StorageKeys.locationOff, "1");
    },
  };
});

/** Where the lists are looking, in a word or two. */
export const usePlaceName = () =>
  useLocationStore((s) => (s.precise ? copy.locationStore.nearYou : (s.place?.name ?? copy.locationStore.athens)));
