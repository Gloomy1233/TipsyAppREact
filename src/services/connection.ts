/** Whether Tipsy can be reached. The one place that asks. */
import NetInfo from "@react-native-community/netinfo";
import { emulatorHost } from "./firebase/config";

// Local emulators work without the internet, so don't look for it there.
NetInfo.configure({ reachabilityShouldRun: () => !emulatorHost });

/** What the phone says. */
let linked = true;
/** What the server says. */
let answering = true;
const listeners = new Set<(online: boolean) => void>();

export const isOnline = () => linked && answering;

function change(next: () => void): void {
  const before = isOnline();
  next();
  if (isOnline() !== before) listeners.forEach((fn) => fn(isOnline()));
}

NetInfo.addEventListener((state) => {
  const next =
    state.isConnected !== false && (!!emulatorHost || state.isInternetReachable !== false);
  change(() => (linked = next));
});

/** So long the server may be quiet before it counts as gone. Changing from wifi to 4G takes a few seconds. */
const PATIENCE_MS = 5000;
let doubt: ReturnType<typeof setTimeout> | undefined;
let ears = 0;

/**
 * Full bars and still no Tipsy: a hotel's sign-in page, a crowd on one mast, a
 * server that is down. Firestore says nothing then, and waits for as long as the
 * app is open. The listener on my own profile is always on, so it can tell.
 */
export function listenToServer() {
  ears += 1;
  const heard = (fromServer: boolean) => {
    if (fromServer) {
      clearTimeout(doubt);
      doubt = undefined;
      change(() => (answering = true));
    } else {
      doubt ??= setTimeout(() => change(() => (answering = false)), PATIENCE_MS);
    }
  };
  return {
    heard,
    stop: () => {
      ears -= 1;
      // Signed out: nobody listens, so nobody knows.
      if (!ears) heard(true);
    },
  };
}

/** The demo lives on this phone, so airplane mode shows nothing there. This does. Gone after a restart. */
let cutOff = false;
export const isDemoCutOff = () => cutOff;
export function cutDemoOff(off: boolean): void {
  cutOff = off;
  listeners.forEach((fn) => fn(isOnline()));
}

export function onConnectionChange(fn: (online: boolean) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
