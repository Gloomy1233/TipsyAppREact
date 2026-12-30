import { useCallback, useState } from "react";

/** Pull to refresh. Turns only for the person who pulled, not whenever something is fetched again. */
export function usePull(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // A failure shows in the list itself.
    void refresh().finally(() => setRefreshing(false));
  }, [refresh]);
  return { refreshing, onRefresh };
}
