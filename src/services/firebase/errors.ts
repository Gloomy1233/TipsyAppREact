/** Firebase's codes, in words the user understands. */
import { AppError } from "../errors";
import { ALREADY_ANSWERED, PARTY_OVER, fullMessage } from "../api/checks";
import { copy } from "@/copy";

const OFFLINE = copy.errors.youreOfflineTryAgain;
const WRONG_LOGIN = copy.errors.thatEmailAndPassword;

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": WRONG_LOGIN,
  "auth/invalid-login-credentials": WRONG_LOGIN,
  "auth/wrong-password": WRONG_LOGIN,
  "auth/user-not-found": WRONG_LOGIN,
  "auth/invalid-email": copy.errors.thatDoesntLookLike,
  "auth/user-disabled": copy.errors.thisAccountHasBeen,
  "auth/email-already-in-use": copy.errors.theresAlreadyAnAccount,
  "auth/weak-password": copy.errors.pickALongerPassword,
  "auth/too-many-requests": copy.errors.tooManyTriesTake,
  "permission-denied": copy.errors.youDontHaveAccess,
  "storage/unauthorized": copy.errors.youDontHaveAccess,
  "not-found": copy.errors.thisIsntThereAnymore,
  "resource-exhausted": copy.errors.tipsyIsVeryBusy,
};

const OFFLINE_CODES = [
  "unavailable",
  "auth/network-request-failed",
  "storage/retry-limit-exceeded",
  "functions/unavailable",
  "functions/deadline-exceeded",
];

/** What `decideRequest` in firebase/functions answers when it says no. */
function decisionMessage(details: unknown): string | null {
  const { reason, left } = (details ?? {}) as { reason?: string; left?: number };
  if (reason === "full") return fullMessage(left ?? 0);
  if (reason === "already-answered") return ALREADY_ANSWERED;
  if (reason === "over") return PARTY_OVER;
  return null;
}

export function toAppError(error: unknown): Error {
  if (error instanceof AppError) return error;
  const { code, details } = (error ?? {}) as { code?: string; details?: unknown };
  if (!code) return error instanceof Error ? error : new Error(String(error));
  const decision = decisionMessage(details);
  if (decision) return new AppError(decision, "full");
  if (code === "storage/canceled") return new AppError(copy.errors.uploadCancelled, "cancelled");
  if (OFFLINE_CODES.includes(code)) return new AppError(OFFLINE, "offline");
  const message = MESSAGES[code];
  if (message) {
    return new AppError(message, /permission-denied|unauthorized/.test(code) ? "forbidden" : "other");
  }
  return error as Error;
}

export const offlineError = () => new AppError(OFFLINE, "offline");
