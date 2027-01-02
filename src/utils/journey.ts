/** Where a guest stands on the way to a party, and the one thing to do about it. */
import type { EventMember, EventRequest, Ring, TipsyEvent } from "@/types/models";
import { deriveEventState } from "./eventState";
import { inKeyHour, opensWhen } from "./night";

/** "I'm downstairs" works from an hour before the start. */
export const RING_OPENS = 60 * 60_000;

/**
 * - `ask`: not asked yet.
 * - `waiting`: asked, no answer.
 * - `early`: in, and the address opens later.
 * - `confirm`: in, and the address opens with "I'm coming".
 * - `loading`: in, and the address should be there but isn't yet.
 * - `ready`: has the address. Nothing to do until the night.
 * - `near`: it is time. At the street door they tell the host.
 * - `told`: the host knows they are downstairs.
 * - `fetched`: somebody is coming down.
 * - `here`: checked in.
 */
export type Stage = "ask" | "waiting" | "early" | "confirm" | "loading" | "ready" | "near" | "told" | "fetched" | "here";

/** The four stops everybody passes, in this order. */
export const STOPS = ["ask", "yes", "address", "arrive"] as const;
export type Stop = (typeof STOPS)[number];

/** How many stops lie behind them. The next one is where they are. */
const PASSED: Record<Stage, number> = {
  ask: 0,
  waiting: 1,
  early: 2,
  confirm: 2,
  loading: 2,
  ready: 3,
  near: 3,
  told: 3,
  fetched: 3,
  here: 4,
};
export const stopsPassed = (stage: Stage): number => PASSED[stage];

/** Null for who has nothing ahead of them: turned down, or the party is over or off. */
export function stageOf({
  event,
  request,
  membership,
  ring,
  now = Date.now(),
}: {
  event: TipsyEvent;
  request: Pick<EventRequest, "status"> | null;
  membership: Pick<EventMember, "checkedInAt"> | null;
  ring: Pick<Ring, "status"> | null;
  now?: number;
}): Stage | null {
  const state = deriveEventState(event, now);
  if (state === "ended" || state === "cancelled") return null;
  if (!membership) {
    if (request?.status === "pending") return "waiting";
    return request?.status === "rejected" || request?.status === "blocked" ? null : "ask";
  }
  if (membership.checkedInAt || ring?.status === "in") return "here";
  if (!event.location.address) {
    if (opensWhen(event, now)) return "early";
    return inKeyHour(event, now) ? "confirm" : "loading";
  }
  if (ring?.status === "taken") return "fetched";
  if (ring?.status === "waiting") return "told";
  return now >= event.startsAt - RING_OPENS ? "near" : "ready";
}
