import type { EventDerivedState, TipsyEvent } from "@/types/models";

const SOON_WINDOW_MS = 2 * 60 * 60 * 1000; // 2h

type Seats = Pick<TipsyEvent, "capacity" | "counts">;

/** Whether this person runs the party. */
export const isEventHost = (
  event: Pick<TipsyEvent, "hostId" | "coHostIds"> | null,
  userId: string | null | undefined,
): boolean => !!event && !!userId && (event.hostId === userId || event.coHostIds.includes(userId));

/** The party a story can name. Everybody sees stories, and an invite-only party stays a secret. */
export const storyTag = (event: TipsyEvent | null | undefined): TipsyEvent | null =>
  event && event.visibility !== "inviteOnly" ? event : null;

/** How many more people fit. The host counts, and so does every friend a guest brings. */
export const placesLeft = (event: Seats): number =>
  Math.max(0, event.capacity - event.counts.approved);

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
