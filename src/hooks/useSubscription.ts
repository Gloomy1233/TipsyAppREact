import { useEffect, useRef, useState } from "react";
import type { Unsubscribe } from "@/services/api";

/**
 * Bridges a listener-style API (Firestore onSnapshot / demo pub-sub) into
 * React state. `subscribe` must be stable per `deps`.
 */
export function useSubscription<T>(
  subscribe: ((cb: (value: T) => void) => Unsubscribe) | null,
  deps: React.DependencyList,
): { data: T | undefined; loading: boolean } {
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const first = useRef(true);

  useEffect(() => {
    if (!subscribe) {
      setData(undefined);
      setLoading(false);
      return;
    }
    first.current = true;
    setLoading(true);
    const unsub = subscribe((value) => {
      setData(value);
      if (first.current) {
        first.current = false;
        setLoading(false);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading };
}
