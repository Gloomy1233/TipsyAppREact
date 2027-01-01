import { useEffect, useId } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { reportError } from "@/services/errors";

/**
 * Keeps the screen on while the page is open. A browser may refuse (too old, or the
 * battery is low), which the package's own hook doesn't expect: then it sleeps as usual.
 */
export function useAwake(): void {
  const tag = useId();
  useEffect(() => {
    const failed = (error: unknown) => reportError(error, "keeping the screen on");
    const on = activateKeepAwakeAsync(tag).then(() => true, failed);
    return () => {
      // Only what went on can be switched off.
      on.then((isOn) => (isOn ? deactivateKeepAwake(tag) : undefined)).catch(failed);
    };
  }, [tag]);
}
