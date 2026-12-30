import { isFirebaseConfigured } from "../firebase/config";
import { storage, StorageKeys } from "../storage";
import type { TipsyApi } from "./types";
import { demoApi, loadDemoDb, resetDemoDb } from "./demoApi";

export * from "./types";
export { loadDemoDb, resetDemoDb, isFirebaseConfigured };

let cached: TipsyApi | null = null;

export function isDemoBackend(): boolean {
  if (!isFirebaseConfigured) return true;
  return storage.getString(StorageKeys.preferDemoBackend) === "1";
}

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
  if (isDemoBackend()) {
    cached = demoApi;
  } else {
    // Loaded on demand, so the demo never starts Firebase.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { firebaseApi } = require("./firebaseApi") as {
      firebaseApi: TipsyApi;
    };
    cached = firebaseApi;
  }
  return cached;
}
