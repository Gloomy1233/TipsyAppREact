import { useCallback, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { AppError, messageOf, reportError } from "@/services/errors";
import { copy } from "@/copy";

/** Tells the user that something they did failed. */
export function useFail(title = copy.action.couldntDoThat) {
  const toast = useToast();
  return useCallback(
    (error: unknown) => {
      const code = error instanceof AppError ? error.code : null;
      if (code === "cancelled") return null;
      if (!code) reportError(error, title);
      const message = messageOf(error);
      // "Slow" isn't a failure: it still goes through.
      if (code === "slow") toast.show("info", copy.action.stillSending, message);
      else toast.show("error", title, message);
      return message;
    },
    [title, toast],
  );
}

/**
 * For everything a tap does: runs it once at a time and says so when it fails.
 *
 *     const vote = useAction((option: string) => getApi().votePoll(...));
 *     <Button loading={vote.busy} onPress={() => vote.run("a")} />
 *
 * `run` answers whether it worked. `error` stays until the next try, for
 * sheets, which cover toasts.
 */
export function useAction<A extends unknown[]>(
  action: (...args: A) => unknown,
  { title }: { title?: string } = {},
) {
  const fail = useFail(title);
  const latest = useRef(action);
  latest.current = action;
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (...args: A): Promise<boolean> => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      setError(null);
      try {
        await latest.current(...args);
        return true;
      } catch (e) {
        setError(fail(e));
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [fail],
  );

  return { run, busy, error };
}
