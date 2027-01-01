import { copy } from "@/copy";
/**
 * The one place where errors are reported. Everything stays on the phone: it
 * goes to the device log and nowhere else. To add a crash service later,
 * change `reportError` and nothing else.
 */

/**
 * Something the user should be told, in words they understand. Any other error
 * is a surprise, and its text is for us, not for them.
 */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: "offline" | "slow" | "full" | "forbidden" | "cancelled" | "age" | "other" = "other",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const offlineError = () => new AppError(copy.errors.youreOfflineTryAgain, "offline");

/** What to show for any error. Never a code or a stack. */
export const messageOf = (error: unknown): string =>
  error instanceof AppError ? error.message : copy.errors.thatDidntWorkGive;

/** @param where what the app was doing, e.g. "listener events/abc" */
export function reportError(error: unknown, where: string): void {
  // warn, not error: console.error covers the screen in development.
  console.warn(`[tipsy] ${where}:`, error);
}

interface GlobalHandler {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
}

let installed = false;

/** Reports errors nothing else caught, then lets React Native handle them as usual. */
export function reportUncaughtErrors(): void {
  const { ErrorUtils } = globalThis as { ErrorUtils?: GlobalHandler };
  if (installed || !ErrorUtils) return;
  installed = true;
  const next = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    reportError(error, isFatal ? "uncaught, fatal" : "uncaught");
    next(error, isFatal);
  });
}
