/** Firebase's codes, in words the user understands. */
import { AppError } from "../errors";
import { ALREADY_ANSWERED, PARTY_OVER, fullMessage } from "../api/checks";

const OFFLINE = "You're offline. Try again once you have a signal.";
const WRONG_LOGIN = "That email and password don't match. Check them and try again.";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": WRONG_LOGIN,
  "auth/invalid-login-credentials": WRONG_LOGIN,
  "auth/wrong-password": WRONG_LOGIN,
  "auth/user-not-found": WRONG_LOGIN,
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/user-disabled": "This account has been closed.",
  "auth/email-already-in-use": "There's already an account with this email. Sign in instead.",
  "auth/weak-password": "Pick a longer password, at least 8 characters.",
  "auth/too-many-requests": "Too many tries. Take a breather and try again in a few minutes.",
  "permission-denied": "You don't have access to this. It may have changed or been removed.",
  "storage/unauthorized": "You don't have access to this. It may have changed or been removed.",
  "not-found": "This isn't there anymore.",
  "resource-exhausted": "Tipsy is very busy right now. Try again in a minute.",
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
  if (code === "storage/canceled") return new AppError("Upload cancelled.", "cancelled");
  if (OFFLINE_CODES.includes(code)) return new AppError(OFFLINE, "offline");
  const message = MESSAGES[code];
  if (message) {
    return new AppError(message, /permission-denied|unauthorized/.test(code) ? "forbidden" : "other");
  }
  return error as Error;
}

export const offlineError = () => new AppError(OFFLINE, "offline");
