import type { EventDerivedState, TipsyEvent } from "@/types/models";

const SOON_WINDOW_MS = 2 * 60 * 60 * 1000; // 2h

/**
 * Resolves the user-facing state of an event, combining the stored status
 * with time and capacity. "cancelled" always wins; "full" only matters for
 * events that have not started yet.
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
  if (event.counts.approved >= event.capacity) return "full";
  if (event.startsAt - now <= SOON_WINDOW_MS) return "startingSoon";
  return "upcoming";
}

export const stateLabel: Record<EventDerivedState, string> = {
  upcoming: "Upcoming",
  startingSoon: "Starting soon",
  live: "Live now",
  ended: "Ended",
  cancelled: "Cancelled",
  full: "Full",
};

export const isJoinable = (state: EventDerivedState) =>
  state === "upcoming" || state === "startingSoon" || state === "live";
