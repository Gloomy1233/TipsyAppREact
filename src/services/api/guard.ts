/**
 * Wraps the Firebase backend, so that every call tells the truth about the
 * connection and fails with words a person understands.
 *
 * Firestore never fails a write without a signal: it waits, for as long as the
 * app is open, and is gone when it closes. So writes don't start offline. One
 * that started and takes too long isn't called failed, because it still goes
 * through: a second try would do it twice.
 */
import { AppError, offlineError } from "../errors";
import { isOnline } from "../connection";
import { toAppError } from "../firebase/errors";
import type { TipsyApi } from "./types";
import { copy } from "@/copy";

const SLOW_MS = 20_000;

const isRead = (name: string) => /^(get|list|search|is|signOut)/.test(name);
/** These report on their own, or don't matter enough to stop anyone. */
const FREE = new Set<keyof TipsyApi>([
  "sendMessage",
  "setTyping",
  "markChatRead",
  "markStoryViewed",
  "markNotificationRead",
  "markRequestSeen",
]);
/** These take as long as they take, and show it. */
const LONG = new Set<keyof TipsyApi>([
  "uploadMedia",
  "postStory",
  "createEvent",
  "updateEvent",
  "updateProfile",
  "signUp",
  "deleteAccount",
]);

async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new AppError(copy.errors.theSignalIsWeak, "slow"),
        ),
      SLOW_MS,
    );
  });
  try {
    return await Promise.race([work, slow]);
  } finally {
    clearTimeout(timer);
  }
}

export function guarded(api: TipsyApi): TipsyApi {
  const entries = Object.entries(api).map(([key, fn]) => {
    const name = key as keyof TipsyApi;
    if (name.startsWith("subscribe") || name === "onAuthChanged") return [name, fn];
    const call = fn as (...args: unknown[]) => Promise<unknown>;
    return [
      name,
      async (...args: unknown[]) => {
        const write = !isRead(name) && !FREE.has(name);
        if (write && !isOnline()) throw offlineError();
        try {
          const work = call(...args);
          return await (write && !LONG.has(name) ? inTime(work) : work);
        } catch (e) {
          throw toAppError(e);
        }
      },
    ];
  });
  return Object.fromEntries(entries) as unknown as TipsyApi;
}
