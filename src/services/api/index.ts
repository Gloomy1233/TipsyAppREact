import { isFirebaseConfigured } from "../firebase/config";
import { storage, StorageKeys } from "../storage";
import { allowLocalMedia } from "@/utils/mediaUrl";
import type { TipsyApi } from "./types";
import { demoApi, loadDemoDb, openDemoDb, resetDemoDb } from "./demoApi";

export * from "./types";
export { loadDemoDb, resetDemoDb, isFirebaseConfigured };

let cached: TipsyApi | null = null;

export function isDemoBackend(): boolean {
  if (!isFirebaseConfigured) return true;
  return storage.getString(StorageKeys.preferDemoBackend) === "1";
}

/**
 * Blocking people and deleting an account need Cloud Functions that the live
 * project doesn't have yet, so the app only offers them where they work.
 */
export const backendHas = (_what: "blocking" | "accountDeletion"): boolean => isDemoBackend();

/** Persist demo vs Firebase when both are available. */
export function setPreferDemoBackend(prefer: boolean): void {
  if (prefer) {
    storage.set(StorageKeys.preferDemoBackend, "1");
  } else {
    storage.delete(StorageKeys.preferDemoBackend);
  }
  cached = null;
}

/**
 * Returns the active backend. Firebase when configured and demo is not preferred,
 * otherwise the bundled demo backend.
 */
export function getApi(): TipsyApi {
  if (cached) return cached;
  allowLocalMedia(isDemoBackend());
  if (isDemoBackend()) {
    openDemoDb();
    cached = demoApi;
  } else {
    // Loaded on demand, so the demo never starts Firebase.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { firebaseApi } = require("./firebaseApi") as {
      firebaseApi: TipsyApi;
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { guarded } = require("./guard") as { guarded: (api: TipsyApi) => TipsyApi };
    cached = guarded(firebaseApi);
  }
  return cached;
}
