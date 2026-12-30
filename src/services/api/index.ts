import { isFirebaseConfigured } from "../firebase/config";
import { storage, StorageKeys } from "../storage";
import { allowLocalMedia } from "@/utils/mediaUrl";
import type { TipsyApi } from "./types";
import { DEMO_USER_ID } from "./seed";
import { demoApi, demoTestPings, demoTricks, loadDemoDb, openDemoDb, resetDemoDb } from "./demoApi";
import { sendTestPing, type TestPing } from "./demoPings";
import { withoutSignal } from "./demoSignal";

export * from "./types";
export type { FeatureApi } from "./featureTypes";
export { DEMO_USER_ID, demoTestPings, demoTricks, loadDemoDb, resetDemoDb, sendTestPing, isFirebaseConfigured };
export type { TestPing };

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
  allowLocalMedia(isDemoBackend());
  if (isDemoBackend()) {
    openDemoDb();
    cached = withoutSignal(demoApi);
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
