import type { EventDerivedState, TipsyEvent } from "@/types/models";

const SOON_WINDOW_MS = 2 * 60 * 60 * 1000; // 2h

type Seats = Pick<TipsyEvent, "capacity" | "counts">;

/** Whether this person runs the party. */
export const isEventHost = (
  event: Pick<TipsyEvent, "hostId" | "coHostIds"> | null,
  userId: string | null | undefined,
): boolean => !!event && !!userId && (event.hostId === userId || event.coHostIds.includes(userId));

/** How many more people fit. The host counts, and so does every friend a guest brings. */
export const placesLeft = (event: Seats): number =>
  Math.max(0, event.capacity - event.counts.approved);

/**
 * How many of `windows` are lit for a party this full. The host alone lights
 * none, one guest lights the first, and only a full house lights them all.
 */
export const litWindows = (event: Seats, windows: number): number => {
  if (event.counts.approved <= 1) return 0;
  if (placesLeft(event) === 0) return windows;
  return Math.min(windows - 1, Math.max(1, Math.round((event.counts.approved / event.capacity) * windows)));
};

/**
 * Resolves the user-facing state of an event, combining the stored status
 * with time and capacity. "cancelled" always wins. "full" is only for parties
 * that haven't started: once live, ask `placesLeft` too.
 */
export function deriveEventState(
  event: Pick<TipsyEvent, "status" | "startsAt" | "endsAt" | "capacity" | "counts">,
  now: number = Date.now(),
): EventDerivedState {
  if (event.status === "cancelled") return "cancelled";
  if (event.status === "ended" || now >= event.endsAt) return "ended";
  if (event.status === "live" || (now >= event.startsAt && now < event.endsAt)) {
    return "live";
  }
  if (placesLeft(event) === 0) return "full";
  if (event.startsAt - now <= SOON_WINDOW_MS) return "startingSoon";
  return "upcoming";
}
