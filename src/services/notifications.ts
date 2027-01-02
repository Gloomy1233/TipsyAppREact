/**
 * What the phone shows while the app is closed: pings from the server, and
 * reminders it sets itself. The app works the same without either.
 *
 * Every part is imported by its own file. The package's index starts push as it
 * loads, and Expo Go on Android answers that with an error on the screen.
 */
import Constants from "expo-constants";
import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";
import type { NotificationResponse } from "expo-notifications";
import cancelAllScheduledNotificationsAsync from "expo-notifications/build/cancelAllScheduledNotificationsAsync";
import cancelScheduledNotificationAsync from "expo-notifications/build/cancelScheduledNotificationAsync";
import dismissAllNotificationsAsync from "expo-notifications/build/dismissAllNotificationsAsync";
import getAllScheduledNotificationsAsync from "expo-notifications/build/getAllScheduledNotificationsAsync";
import { AndroidImportance } from "expo-notifications/build/NotificationChannelManager.types";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-notifications/build/NotificationPermissions";
import { SchedulableTriggerInputTypes } from "expo-notifications/build/Notifications.types";
import {
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  getLastNotificationResponse,
} from "expo-notifications/build/NotificationsEmitter";
import { setNotificationHandler } from "expo-notifications/build/NotificationsHandler";
import scheduleNotificationAsync from "expo-notifications/build/scheduleNotificationAsync";
import setNotificationChannelAsync from "expo-notifications/build/setNotificationChannelAsync";
import { copy } from "@/copy";
import { reportError } from "./errors";
import { storage, StorageKeys } from "./storage";

/** `ask`: nobody said no yet. `blocked`: somebody did, so we don't bring it up again. `none`: a browser, which gets no pings. */
export type PingAccess = "granted" | "ask" | "blocked" | "none";
/** What it is about, never where to go: `routeOf` decides that. */
export type PingData = Record<string, unknown>;
export interface PingText {
  title: string;
  body: string;
}

/** The server sends to this channel too: `firebase/functions/src/pings.ts`. */
const CHANNEL = "default";

// -- permission --------------------------------------------------------------------

/**
 * Android says "denied" before anybody was asked, and that it can be asked again
 * after a no. We ask once, so the no is kept here.
 */
export async function readAccess(): Promise<PingAccess> {
  const now = await getPermissionsAsync();
  if (now.status === "granted") return "granted";
  return now.canAskAgain && !storage.getString(StorageKeys.pingsRefused) ? "ask" : "blocked";
}

/** Opens the phone's own question. Only after someone said that they want pings. */
export async function askPermission(): Promise<PingAccess> {
  await makeChannel();
  const { status } = await requestPermissionsAsync();
  if (status === "granted") return "granted";
  storage.set(StorageKeys.pingsRefused, "1");
  return "blocked";
}

/** Android lets us ask a second time. We do that only when someone taps for it, in Settings. */
export const canAskAgain = async (): Promise<boolean> => (await getPermissionsAsync()).canAskAgain;

/** Android shows nothing without a channel, not even the question. */
async function makeChannel() {
  if (Platform.OS !== "android") return;
  await setNotificationChannelAsync(CHANNEL, {
    name: copy.pings.channel,
    importance: AndroidImportance.HIGH,
  });
}

// -- push --------------------------------------------------------------------------

/** How long to wait before each question to Google. Its first answer to a new phone is often "not now". */
const TRIES = [0, 1500, 4000];

/** This phone's address for pings from the server, or null where there can't be one. */
export async function readToken(): Promise<string | null> {
  if (isRunningInExpoGo()) return null;
  await makeChannel();
  // Only here: loading this file is what Expo Go complains about.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { default: getExpoPushTokenAsync } = require("expo-notifications/build/getExpoPushTokenAsync") as {
    default: (options: { projectId?: string; devicePushToken: { type: string; data: string } }) => Promise<{ data: string }>;
  };
  const eas = Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined;
  const devicePushToken = { type: Platform.OS, data: await readDeviceToken() };
  return (await getExpoPushTokenAsync({ projectId: eas?.projectId, devicePushToken })).data;
}

/**
 * The address Google or Apple gave this phone. The package has a function for this
 * too, but after one failure it repeats that failure until the app is closed (0.32.17).
 */
async function readDeviceToken(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { default: phone } = require("expo-notifications/build/PushTokenManager") as {
    default: { getDevicePushTokenAsync: () => Promise<string> };
  };
  let refusal: unknown;
  for (const wait of TRIES) {
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      return await phone.getDevicePushTokenAsync();
    } catch (e) {
      refusal = e;
    }
  }
  throw refusal;
}

/** Why there is no address, in one word. Google's own, like SERVICE_NOT_AVAILABLE, if it gave one. */
export function refusalOf(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  const own = typeof code === "string" ? code : "unknown";
  if (own !== "E_REGISTRATION_FAILED" || typeof message !== "string") return own;
  const words = message.match(/\b[A-Z]{3,}(?:_[A-Z]+)*\b/g)?.filter((word) => word !== own);
  return words?.at(-1) ?? own;
}

// -- reminders on this phone ----------------------------------------------------------

/** One at a time, so that setting and taking back can't overtake each other. */
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
  const mine = queue.then(work);
  queue = mine.catch(() => undefined);
  return mine;
};

const setAlarm = async (key: string, at: number, text: PingText, data: PingData) => {
  await makeChannel();
  await scheduleNotificationAsync({
    identifier: key,
    content: { ...text, data: { ...data, at } },
    trigger: { type: SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
};

/** Shows it at that time, also when the app is closed. The same key again replaces it. Can be some minutes late. */
export const scheduleLocal = (key: string, at: number, text: PingText, data: PingData): Promise<void> =>
  inTurn(() => (at > Date.now() ? setAlarm(key, at, text, data) : cancelScheduledNotificationAsync(key)));

export const cancelLocal = (key: string): Promise<void> => inTurn(() => cancelScheduledNotificationAsync(key));

export interface Reminder extends PingText {
  key: string;
  at: number;
  data: PingData;
}

/**
 * Set since the app started. Force-stopping an app deletes its alarms on Android,
 * and some phones do that on a swipe. They stay on the list, so the list alone
 * can't be trusted: after each start everything is set once more.
 */
const setThisRun = new Map<string, string>();

/** Makes the reminders whose key starts with `prefix` exactly these. */
export const syncReminders = (prefix: string, wanted: Reminder[]): Promise<void> =>
  inTurn(async () => {
    const there = (await getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(prefix));
    for (const { identifier } of there) {
      if (!wanted.some((r) => r.key === identifier)) await cancelScheduledNotificationAsync(identifier);
    }
    for (const { key, at, title, body, data } of wanted) {
      const what = `${at} ${body}`;
      if (setThisRun.get(key) === what && there.some((n) => n.identifier === key)) continue;
      await setAlarm(key, at, { title, body }, data);
      setThisRun.set(key, what);
    }
  });

/** For the next person on this phone: nothing more comes, and nothing is left on the screen. */
export const forgetLocal = (): Promise<void> =>
  inTurn(async () => {
    clearLastNotificationResponse();
    await cancelAllScheduledNotificationsAsync();
    await dismissAllNotificationsAsync();
  });

// -- arriving and tapping ----------------------------------------------------------------

/** A ping about the screen someone is looking at would only repeat it. */
export function showPingsUnless(isOpen: (data: PingData) => boolean): void {
  setNotificationHandler({
    handleNotification: async ({ request }) => {
      const show = !isOpen(request.content.data ?? {});
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: false, shouldSetBadge: false };
    },
  });
}

/** Also tells about the tap that started the app. Each one once. */
export function onPingTapped(open: (data: PingData) => void): () => void {
  let last = "";
  const tapped = ({ notification }: NotificationResponse) => {
    const id = `${notification.request.identifier} ${notification.date}`;
    if (id === last) return;
    last = id;
    try {
      clearLastNotificationResponse();
    } catch (e) {
      reportError(e, "forgetting a tapped ping");
    }
    open(notification.request.content.data ?? {});
  };
  const first = getLastNotificationResponse();
  if (first) tapped(first);
  const sub = addNotificationResponseReceivedListener(tapped);
  return () => sub.remove();
}
