/**
 * Synchronous local storage facade.
 *
 * Backed by an in-memory map hydrated from AsyncStorage at startup (see
 * `hydrateStorage`). This gives MMKV-like synchronous reads without a native
 * module, so the app still runs in Expo Go. Swap the backend for
 * `react-native-mmkv` when moving to a dev build — the API is identical.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportError } from "./errors";

export const StorageKeys = {
  themePreference: "tipsy.theme",
  /** Pastel or neon. Not there until someone chose. */
  look: "tipsy.look",
  /** The demo's session. Firebase keeps its own. */
  authUser: "tipsy.auth.user",
  /** Who was signed in to the live backend last. */
  lastUser: "tipsy.auth.last",
  locationCache: "tipsy.location.cache",
  /** The city or area someone named instead of sharing where they are. */
  chosenPlace: "tipsy.location.place",
  /** Someone asked us not to look where they are. */
  locationOff: "tipsy.location.off",
  discoveryFilters: "tipsy.discovery.filters",
  mockDb: "tipsy.mock.db",
  /** A party hosted again adds the id of the earlier one. */
  draftEvent: "tipsy.draft.event",
  /** "How a party works" on Home was read and closed. */
  firstSteps: "tipsy.home.first",
  preferDemoBackend: "tipsy.backend.demo",
  /** The address the server pings this phone at, for whoever is signed in. */
  pushToken: "tipsy.pings.token",
  /** The phone's own question about pings got a no. It isn't asked twice. */
  pingsRefused: "tipsy.pings.refused",
  /** Offers of pings that were answered, either way. */
  pingOffers: "tipsy.pings.offers",
  /** "I'm coming", said without a signal and not sent yet. */
  waitingYes: "tipsy.key.waiting",
  /** What the host let the room choose from last time. */
  lastSongs: "tipsy.ending.songs",
  /** A thank-you or a job given back, said without a signal. */
  later: "tipsy.later",
  /** An invite opened before there was an account. */
  waitingCode: "tipsy.invite.waiting",
  /** Which bell to ring, for parties whose address is open. */
  entries: "tipsy.door.entries",
  /** Which yes the door has opened for: request and time of the answer. */
  yesSeen: "tipsy.yes.seen",
} as const;

type Key = (typeof StorageKeys)[keyof typeof StorageKeys] | string;

const cache = new Map<string, string>();
let hydrated = false;

export async function hydrateStorage(): Promise<void> {
  if (hydrated) return;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const tipsyKeys = keys.filter((k) => k.startsWith("tipsy."));
    if (tipsyKeys.length > 0) {
      const pairs = await AsyncStorage.multiGet(tipsyKeys);
      for (const [k, v] of pairs) {
        if (v != null) cache.set(k, v);
      }
    }
  } finally {
    hydrated = true;
  }
}

export const storage = {
  getString(key: Key): string | undefined {
    return cache.get(key);
  },
  set(key: Key, value: string): void {
    cache.set(key, value);
    AsyncStorage.setItem(key, value).catch((e) => reportError(e, `saving ${key}`));
  },
  delete(key: Key): void {
    cache.delete(key);
    AsyncStorage.removeItem(key).catch((e) => reportError(e, `deleting ${key}`));
  },
  /** Everything whose key starts like this, such as every draft. */
  deleteAll(prefix: Key): void {
    [...cache.keys()].filter((key) => key.startsWith(prefix)).forEach((key) => this.delete(key));
  },
  getObject<T>(key: Key): T | undefined {
    const raw = cache.get(key);
    if (!raw) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  },
  setObject(key: Key, value: unknown): void {
    this.set(key, JSON.stringify(value));
  },
};
