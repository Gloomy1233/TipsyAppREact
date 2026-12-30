import { act, renderRouter, screen } from "expo-router/testing-library";
import { getApi, resetDemoDb } from "@/services/api";
import { queryClient } from "@/services/queryClient";
import { storage, StorageKeys } from "@/services/storage";
import { useAuthStore } from "@/store/authStore";

/** Runs demo backend calls, which wait on timers, to their end. */
export async function settle<T>(work: Promise<T>): Promise<T> {
  let done = false;
  const tracked = work.finally(() => (done = true));
  tracked.catch(() => {});
  while (!done) await act(() => jest.advanceTimersByTimeAsync(100));
  return tracked;
}

/** A fresh demo city, signed out, on a phone that never ran the app. */
export function freshPhone() {
  jest.useFakeTimers();
  storage.delete(StorageKeys.onboardingDone);
  storage.deleteAll(StorageKeys.draftEvent);
  // Chosen already. `sign-in.test.tsx` has the phone where it isn't.
  storage.set(StorageKeys.look, "pastel");
  resetDemoDb();
}

/** Opens the real app at a route. `handle` is a person from docs/renewal/DEMO.md. */
export async function openApp(url: string, handle?: string) {
  // A second visit starts like a cold start: nothing kept in memory.
  queryClient.clear();
  if (handle) {
    const id = await settle(getApi().signIn(`${handle}@tipsy.demo`, "any"));
    const seen = storage.getObject<string[]>(StorageKeys.onboardingDone) ?? [];
    storage.setObject(StorageKeys.onboardingDone, [...seen, id]);
  }
  useAuthStore.getState().restart();
  renderRouter("./app", { initialUrl: url });
  await act(() => jest.advanceTimersByTimeAsync(1000));
  return screen;
}

/** The route on screen. The library's types leave this method out. */
export const currentPath = () => (screen as unknown as { getPathname(): string }).getPathname();
