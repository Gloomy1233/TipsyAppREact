import {
  focusManager,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from "@tanstack/react-query";
import { AppState } from "react-native";
import { isOnline, onConnectionChange } from "./connection";
import { AppError, reportError } from "./errors";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => reportError(error, `query ${query.queryKey.slice(0, 2).join("/")}`),
  }),
  mutationCache: new MutationCache({
    onError: (error) => {
      // A no with a reason isn't a fault. The user reads it on the spot.
      if (!(error instanceof AppError)) reportError(error, "mutation");
    },
  }),
  defaultOptions: {
    queries: {
      retry: (failures, error) => failures < 1 && !(error instanceof AppError),
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      // Always try. The demo needs no signal, and the live backend answers
      // "you're offline" itself, which keeps the old list on screen.
      networkMode: "always",
      refetchOnReconnect: true,
    },
    mutations: { networkMode: "always" },
  },
});

/** Lists refresh when the app comes back to the front or finds a signal again. */
export function watchAppAndConnection(): () => void {
  onlineManager.setOnline(isOnline());
  const offConnection = onConnectionChange((online) => onlineManager.setOnline(online));
  const app = AppState.addEventListener("change", (state) =>
    focusManager.setFocused(state === "active"),
  );
  return () => {
    offConnection();
    app.remove();
  };
}
