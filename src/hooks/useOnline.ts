import { useSyncExternalStore } from "react";
import { isDemoBackend } from "@/services/api";
import { isOnline, onConnectionChange } from "@/services/connection";

/** False when the live backend can't be reached. The demo is always there. */
export const useOnline = (): boolean =>
  useSyncExternalStore(onConnectionChange, () => isDemoBackend() || isOnline());
