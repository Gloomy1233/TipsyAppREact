/**
 * The one place where errors are reported. Everything stays on the phone: it
 * goes to the device log and nowhere else. To add a crash service later,
 * change `reportError` and nothing else.
 */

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
