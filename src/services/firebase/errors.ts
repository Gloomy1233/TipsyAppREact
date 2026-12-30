/** Firebase's codes, in words the user understands. */
import { AppError } from "../errors";
import { refusal } from "../api/checks";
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

export function toAppError(error: unknown): Error {
  if (error instanceof AppError) return error;
  const { code, details } = (error ?? {}) as { code?: string; details?: unknown };
  if (!code) return error instanceof Error ? error : new Error(String(error));
  const { reason, left } = (details ?? {}) as { reason?: string; left?: number };
  const no = refusal(reason, left);
  if (no) return no;
  if (code === "storage/canceled") return new AppError(copy.errors.uploadCancelled, "cancelled");
  if (OFFLINE_CODES.includes(code)) return new AppError(OFFLINE, "offline");
  const message = MESSAGES[code];
  if (message) {
    return new AppError(message, /permission-denied|unauthorized/.test(code) ? "forbidden" : "other");
  }
  return error as Error;
}

export const offlineError = () => new AppError(OFFLINE, "offline");
