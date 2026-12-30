/** Rules both backends share, with the words the user reads. Firestore rules enforce them too. */
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { AppError } from "../errors";

export const TITLE_MAX = 60;

export function assertCanAsk(event: TipsyEvent | null, userId: string, age: number | null): void {
  if (!event) throw new AppError("This party isn't available anymore.");
  if (event.hostId === userId) throw new AppError("It's your own party. You're in.");
  const state = deriveEventState(event);
  if (state === "ended") throw new AppError("This party is over.");
  if (state === "cancelled") throw new AppError("This party was cancelled.");
  if (event.minAge == null) return;
  if (age == null) throw new AppError("The host needs to know your age. Add your birthday first.", "age");
  if (age < event.minAge) throw new AppError(`This party is for ${event.minAge} and over.`, "age");
}

export const fullMessage = (left: number): string =>
  left === 0
    ? "The party is full. Make more room first, then let them in."
    : `Only ${left} ${left === 1 ? "place" : "places"} left, and they need more.`;

export const ALREADY_ANSWERED = "Someone already answered this one.";
export const PARTY_OVER = "The party is over, so there's nothing left to answer.";
