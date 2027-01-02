import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { AppError, messageOf, reportError } from "@/services/errors";
import { copy } from "@/copy";

/** Tells the user that something they did failed. */
export function useFail(title = copy.action.couldntDoThat) {
  const toast = useToast();
  return useCallback(
    (error: unknown, inline = false) => {
      const code = error instanceof AppError ? error.code : null;
      if (code === "cancelled") return null;
      if (!code) reportError(error, title);
      const message = messageOf(error);
      if (inline) return message;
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
 *
 * `inline` is for a page that shows `error` itself, next to what was tapped: no toast then.
 *
 * `until` is for a button that is needed again at once, as in a game: what the
 * action changes. Firestore shows a change before the server has it, and on a
 * weak signal long before. Once it shows, the button is free for the next tap.
 */
export function useAction<A extends unknown[]>(
  action: (...args: A) => unknown,
  { title, until, inline }: { title?: string; until?: string | number | null; inline?: boolean } = {},
) {
  const fail = useFail(title);
  const latest = useRef(action);
  latest.current = action;
  /** The run that the button waits for. */
  const running = useRef<object | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    running.current = null;
    setBusy(false);
  }, [until]);

  const run = useCallback(
    async (...args: A): Promise<boolean> => {
      if (running.current) return false;
      const mine = {};
      running.current = mine;
      setBusy(true);
      setError(null);
      try {
        await latest.current(...args);
        return true;
      } catch (e) {
        const message = fail(e, inline);
        if (running.current === mine) setError(message);
        return false;
      } finally {
        if (running.current === mine) {
          running.current = null;
          setBusy(false);
        }
      }
    },
    [fail, inline],
  );

  return { run, busy, error };
}
