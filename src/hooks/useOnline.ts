import { useSyncExternalStore } from "react";
import { isDemoBackend } from "@/services/api";
import { isDemoCutOff, isOnline, onConnectionChange } from "@/services/connection";

/** False when the live backend can't be reached. The demo is always there, unless Settings cut it off. */
export const useOnline = (): boolean =>
  useSyncExternalStore(onConnectionChange, () => (isDemoBackend() ? !isDemoCutOff() : isOnline()));
