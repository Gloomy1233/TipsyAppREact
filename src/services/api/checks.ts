/** Rules both backends share, with the words the user reads. Firestore rules enforce them too. */
import type { Game, GameKind, Ring, TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { SEATS } from "@/utils/games";
import { inKeyHour } from "@/utils/night";
import { AppError } from "../errors";
import { copy } from "@/copy";

export function assertCanAsk(event: TipsyEvent | null, userId: string, age: number | null): void {
  if (!event) throw new AppError(copy.refused.thisPartyIsntAvailable);
  if (event.hostId === userId) throw new AppError(copy.refused.itsYourOwnParty);
  const state = deriveEventState(event);
  if (state === "ended") throw new AppError(copy.refused.thisPartyIsOver);
  if (state === "cancelled") throw new AppError(copy.refused.thisPartyWasCancelled);
  if (event.minAge == null) return;
  if (age == null) throw new AppError(copy.refused.theHostNeedsTo, "age");
  if (age < event.minAge) throw new AppError(copy.refused.thisPartyIsFor(event.minAge), "age");
}

export const fullMessage = (left: number): string =>
  left === 0
    ? copy.refused.thePartyIsFull
    : copy.refused.onlyLeftAndThey(left);

const { errors, refused } = copy;

const REFUSED: Record<string, string> = {
  "bad-request": errors.thatDidntWorkGive,
  "no-request": errors.thisRequestIsntThere,
  "no-event": refused.thisPartyIsntAvailable,
  "not-host": errors.youDontHaveAccess,
  "already-answered": refused.someoneAlreadyAnsweredThis,
  over: refused.thePartyIsOver,
  "age-needed": refused.addABirthdayFirst,
  "too-young": refused.theyreTooYoung,
  "no-job": refused.theyTookTheOfferBack,
  "job-taken": refused.somebodyHasThatJob,
  "not-in": refused.notOnTheList,
  "no-guest": refused.thatFriendIsntThere,
  used: refused.thisCodeIsUsed,
  closed: refused.thisCodeIsClosed,
  unknown: refused.weDontKnowThisCode,
  "already-in": refused.youreAlreadyIn,
  "too-many-tries": refused.tooManyWrongCodes,
  "too-many-invites": refused.thatsEnoughCodes,
  "try-again": errors.thatDidntWorkGive,
  "review-not-there": refused.reviewNotThere,
  "review-friend": refused.reviewFriend,
  "review-early": refused.reviewEarly,
  "review-late": refused.reviewLate,
  "meet-full": refused.meetFull,
  "meet-not-in": refused.meetNotIn,
  "meet-gone": refused.meetGone,
  "meet-wrong-picture": refused.meetWrongPicture,
  "meet-asked": refused.meetAsked,
  "meet-busy": refused.meetBusy,
  "meet-enough": refused.meetEnough,
  "meet-not-here": refused.meetNotHere,
  "meet-adults": refused.meetAdults,
  "meet-off": refused.meetOff,
};

/** The reasons with which functions say no, in firebase/functions/src. Null for one we don't know. */
export function refusal(reason: string | undefined, left = 0): AppError | null {
  if (reason === "full") return new AppError(fullMessage(left), "full");
  const words = reason && REFUSED[reason];
  if (!words) return null;
  const code = reason === "not-host" ? "forbidden" : /^(age-needed|too-young)$/.test(reason) ? "age" : "other";
  return new AppError(words, code);
}

type Night = Pick<TipsyEvent, "status" | "startsAt" | "endsAt" | "keyHour">;

const isOver = (e: Night) => e.status === "cancelled" || e.status === "ended" || e.endsAt <= Date.now();

export function assertCanConfirm(event: Night): void {
  if (!inKeyHour(event)) throw new AppError(refused.notTheHourYet);
}

const HOUR = 3_600_000;
const RING_AGAIN = 60_000;
export const RINGS_A_NIGHT = 5;

export function assertCanRing(event: Night, last: Ring | null): void {
  if (isOver(event)) throw new AppError(refused.thisPartyIsOver);
  if (Date.now() < event.startsAt - HOUR) throw new AppError(refused.theDoorOpensLater);
  if (!last) return;
  if (last.status === "in") throw new AppError(refused.youreInside);
  if (last.count >= RINGS_A_NIGHT) throw new AppError(refused.thatsEnoughRinging);
  if (Date.now() < last.at + RING_AGAIN) throw new AppError(refused.theyHeardYou);
}

export function assertCanStartEnding(event: Night): void {
  if (isOver(event)) throw new AppError(refused.thisPartyIsOver);
  if (Date.now() < event.startsAt + HOUR) throw new AppError(refused.itsTooEarlyToEnd);
}

/** Taking "three songs left" back. */
export const UNDO_MS = 2 * 60_000;

/** Games are for the night itself. */
export function assertCanPlay(event: Night): void {
  if (isOver(event)) throw new AppError(refused.thisPartyIsOver);
  if (Date.now() < event.startsAt) throw new AppError(refused.gamesWaitForTheParty);
}

export function assertCanSit(game: Game | null, userId: string): asserts game is Game {
  if (!game) throw new AppError(refused.theGameIsOver);
  if (game.players.includes(userId)) return;
  if (game.players.length >= SEATS) throw new AppError(refused.theTableIsFull);
}

/** A new table, with its dealer at it. */
export const newGame = (dealerId: string, kind: GameKind, sips: boolean): Omit<Game, "startedAt" | "roundAt"> => ({
  kind,
  sips,
  seed: Math.floor(Math.random() * 1_000_000),
  round: 0,
  phase: "ask",
  turnId: null,
  choice: null,
  tally: {},
  players: [dealerId],
  dealerId,
});

/** What changes when somebody gets up. Null when nobody is left. */
export function withoutPlayer(game: Game, userId: string): Partial<Game> | null {
  const players = game.players.filter((id) => id !== userId);
  if (!players.length) return null;
  return {
    players,
    ...(game.dealerId === userId && { dealerId: players[0]! }),
    ...(game.turnId === userId && { turnId: null }),
  };
}

/** From the start until two hours after the end: before the notes go out. */
export function assertCanThank(event: Night): void {
  const now = Date.now();
  const open = event.status !== "cancelled" && now >= event.startsAt && now < event.endsAt + 2 * HOUR;
  if (!open) throw new AppError(refused.notesAreForTheNight);
}

/** A code as people type it: case, spaces and the dash don't matter. */
export const cleanCode = (typed: string): string => typed.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
