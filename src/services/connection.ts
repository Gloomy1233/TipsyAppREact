/** Whether the phone is online. The one place that asks. */
import NetInfo from "@react-native-community/netinfo";
import { emulatorHost } from "./firebase/config";

// Local emulators work without the internet, so don't look for it there.
NetInfo.configure({ reachabilityShouldRun: () => !emulatorHost });

let online = true;
const listeners = new Set<(online: boolean) => void>();

NetInfo.addEventListener((state) => {
  const next =
    state.isConnected !== false && (!!emulatorHost || state.isInternetReachable !== false);
  if (next === online) return;
  online = next;
  listeners.forEach((fn) => fn(online));
});

export const isOnline = () => online;

export function onConnectionChange(fn: (online: boolean) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
