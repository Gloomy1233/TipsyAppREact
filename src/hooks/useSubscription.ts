import { useCallback, useEffect, useState } from "react";
import type { OnError, Unsubscribe } from "@/services/api";

interface State<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
}

export interface Subscription<T> extends State<T> {
  /** Starts again after an error. A listener that failed never recovers by itself. */
  retry: () => void;
}

/**
 * Bridges a listener-style API (Firestore onSnapshot / demo pub-sub) into
 * React state. `subscribe` must be stable per `deps`. `keep` holds on to the
 * old value while a longer version of the same list loads.
 */
export function useSubscription<T>(
  subscribe: ((cb: (value: T) => void, onError: OnError) => Unsubscribe) | null,
  deps: React.DependencyList,
  { keep = false }: { keep?: boolean } = {},
): Subscription<T> {
  const idle = !subscribe;
  const [state, setState] = useState<State<T>>({ data: undefined, error: null, loading: !idle });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    if (!subscribe) {
      setState({ data: undefined, error: null, loading: false });
      return;
    }
    setState((s) => ({ data: keep ? s.data : undefined, error: null, loading: true }));
    const stop = subscribe(
      (data) => {
        if (live) setState({ data, error: null, loading: false });
      },
      (error) => {
        if (live) setState((s) => ({ ...s, error, loading: false }));
      },
    );
    return () => {
      live = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, idle, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Allowed to listen since this render: the effect hasn't run yet, so nothing is known.
  const starting = !idle && !state.loading && !state.error && state.data === undefined;
  return { ...state, loading: state.loading || starting, retry };
}
