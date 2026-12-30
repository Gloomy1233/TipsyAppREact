/** Rules both backends share, with the words the user reads. Firestore rules enforce them too. */
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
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

export const ALREADY_ANSWERED = copy.refused.someoneAlreadyAnsweredThis;
export const PARTY_OVER = copy.refused.thePartyIsOver;
