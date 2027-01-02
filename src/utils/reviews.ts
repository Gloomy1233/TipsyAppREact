/** What guests say about a host. Counted by the server: see firebase/functions/src/reviews.ts. */
import type { EventMember, Friendship, HostScore, ReviewAgain, ReviewGood, TipsyEvent } from "@/types/models";
import { deriveEventState, isEventHost } from "./eventState";

const DAY = 24 * 3_600_000;
/** How long after the end somebody can say how it was. The same number as on the server. */
export const REVIEW_MS = 5 * DAY;
/** Fewer voices, and everybody would know whose they are. */
export const VOICES = 5;
export const GOOD_MAX = 3;
/** Before that, a number about somebody says nothing. */
export const RECORD_FROM = 3;

export const AGAIN: readonly ReviewAgain[] = ["yes", "maybe", "no"];
export const GOOD: readonly ReviewGood[] = ["safe", "warm", "music", "people", "described"];

/** Friends say nice things. Those who became friends at the party may. */
export const knewBefore = (friendship: Friendship | null | undefined, event: Pick<TipsyEvent, "startsAt">): boolean =>
  friendship?.status === "accepted" && (friendship.acceptedAt ?? 0) < event.startsAt;

/** Only who was really there, isn't a host, didn't know the host before, and not for ever. */
export const canReview = (event: TipsyEvent, member: EventMember | null, friendship: Friendship | null | undefined, now: number): boolean =>
  !!member?.checkedInAt &&
  !isEventHost(event, member.userId) &&
  deriveEventState(event, now) === "ended" &&
  now < event.endsAt + REVIEW_MS &&
  !knewBefore(friendship, event);

/** What guests liked most, at most three, and only what at least a third of them said. */
export const likedMost = (score: HostScore): ReviewGood[] =>
  GOOD.filter((g) => score.liked[g] * 3 >= score.of)
    .sort((a, b) => score.liked[b] - score.liked[a])
    .slice(0, GOOD_MAX);
