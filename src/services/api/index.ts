import { isFirebaseConfigured } from "../firebase/config";
import { storage, StorageKeys } from "../storage";
import type { TipsyApi } from "./types";
import { demoApi, loadDemoDb, resetDemoDb } from "./demoApi";

export * from "./types";
export { DEMO_USER_ID } from "./seed";
export { loadDemoDb, resetDemoDb };

let cached: TipsyApi | null = null;

function useDemoBackend(): boolean {
  if (process.env.EXPO_PUBLIC_USE_DEMO === "1") return true;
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
  resetApiCache();
}

export function resetApiCache(): void {
  cached = null;
}

/**
 * Returns the active backend. Firebase when configured and demo is not preferred,
 * otherwise the bundled demo backend.
 */
export function getApi(): TipsyApi {
  if (cached) return cached;
  if (useDemoBackend()) {
    cached = demoApi;
  } else {
    const { firebaseApi } = require("./firebaseApi") as {
      firebaseApi: TipsyApi;
    };
    cached = firebaseApi;
  }
  return cached;
}

export const isDemoBackend = () => useDemoBackend();
