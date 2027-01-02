import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { isNewYes, markYesSeen } from "@/services/yesSeen";
import type { EventRequest } from "@/types/models";

/** On this screen, with the app open: somebody is looking. */
function useInFront(): boolean {
  const focused = useIsFocused();
  const [away, setAway] = useState(AppState.currentState === "background");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setAway(state === "background"));
    return () => sub.remove();
  }, []);
  return focused && !away;
}

/**
 * The second of the yes. `due` from the moment the host said yes until the door
 * has opened for it. `show`: it stands in front of the page, unless something
 * else is in the way (`ready`). `awake`: somebody looks, so it may begin.
 * `waited`: the answer came while they looked.
 */
export function useNewYes(request: EventRequest | null, ready: boolean) {
  const awake = useInFront();
  const [opened, setOpened] = useState<string | null>(null);
  const yes = request?.status === "approved" ? `${request.id} ${request.answeredAt}` : null;
  // Only asked when the answer changes: it is marked as seen when it begins, not when it ends.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const isNew = useMemo(() => !!request && isNewYes(request), [yes]);
  const due = isNew && opened !== yes;
  const show = due && ready;
  const waited = useRef(false);
  if (request?.status === "pending") waited.current = true;
  useEffect(() => {
    if (show && awake && request) markYesSeen([request]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, awake]);
  return { due, show, awake, waited: waited.current, done: useCallback(() => setOpened(yes), [yes]) };
}
