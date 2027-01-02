import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { usePathname, useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { onPingTapped, showPingsUnless, syncReminders } from "@/services/notifications";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { usePingStore, type PingOffer } from "@/store/pingStore";
import type { PingSettings } from "@/types/models";
import { JOB, KEY, plannedJobs, plannedKeys, plannedReminders, routeOf, START } from "@/utils/pings";
import { copy } from "@/copy";
import { useAction } from "./useAction";
import { useAttendingEvents, useMyRequests } from "./useEvents";

/** What someone wants to be pinged about, on all their phones. */
export function usePingSettings() {
  const userId = useMyUserId();
  const qc = useQueryClient();
  const queryKey = ["pings", userId];
  const query = useQuery({
    queryKey,
    queryFn: () => getApi().getPingSettings(userId!),
    enabled: !!userId,
  });
  const save = useAction(
    async (patch: Partial<PingSettings>) => {
      await getApi().setPingSettings(userId!, patch);
      qc.setQueryData<PingSettings>(queryKey, (now) => now && { ...now, ...patch });
    },
    { title: copy.settings.couldntChangeThat },
  );
  return { settings: query.data, error: query.error, retry: query.refetch, save };
}

/** Whether a ping about this really arrives here. Only then may the app promise one. */
export function useWillPing(kind: keyof PingSettings): boolean {
  const canArrive = usePingStore((s) => s.access === "granted" && s.reachable);
  const { settings } = usePingSettings();
  return canArrive && !!settings?.[kind];
}

/** "Want to know when …?" Once for a guest, once for a host and once in Chats, as long as the phone can still be asked. */
export function usePingOffer(offer: PingOffer) {
  const userId = useMyUserId();
  const open = usePingStore((s) => s.access === "ask" && !s.answered.includes(offer));
  const { ask, answer } = usePingStore.getState();
  const tell = useAction(async () => {
    if (!userId) return;
    await ask(userId);
    answer(offer);
  });
  return { open, tell, later: () => answer(offer) };
}

/**
 * Everything about pings that isn't on a screen. Used once, while someone is
 * signed in: registers the phone, keeps the reminders right and follows a tap.
 */
export function usePings() {
  const router = useRouter();
  const userId = useMyUserId();
  const quiet = useMyProfile()?.settings.quiet;
  const allowed = usePingStore((s) => s.access === "granted");
  const { settings } = usePingSettings();
  const { requests } = useMyRequests();
  const { data: attending } = useAttendingEvents(userId ?? undefined);

  // Someone may have changed it in the phone's settings meanwhile.
  useEffect(() => {
    if (!userId) return;
    const look = () =>
      usePingStore
        .getState()
        .refresh(userId)
        .catch((e) => reportError(e, "reading what pings are allowed"));
    look();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
    });
    return () => sub.remove();
  }, [userId]);

  useEffect(() => {
    // Not known yet isn't the same as nothing to remind of.
    if (!userId || !attending || !settings || !quiet) return;
    const wanted = allowed && settings.parties && !quiet.includes("going");
    Promise.all([
      syncReminders(START, wanted ? plannedReminders(attending) : []),
      syncReminders(KEY, wanted ? plannedKeys(attending) : []),
      syncReminders(JOB, wanted ? plannedJobs(attending, requests) : []),
    ]).catch((e) => reportError(e, "setting reminders"));
  }, [userId, attending, requests, settings, quiet, allowed]);

  const pathname = usePathname();
  const here = useRef(pathname);
  here.current = pathname;
  useEffect(() => {
    // Also asked after the app was put away. Then nobody is looking, whatever screen it was on.
    showPingsUnless((data) => !putAway() && pathOf(routeOf(data)) === here.current);
  }, []);

  const [tapped, setTapped] = useState<Href | null>(null);
  useEffect(() => onPingTapped((data) => setTapped(routeOf(data))), []);
  // A tap can start the app. Until the first screen is there, "/" is on its way to it.
  const arrived = pathname !== "/";
  useEffect(() => {
    if (!tapped || !arrived) return;
    setTapped(null);
    if (pathOf(tapped) !== here.current) router.push(tapped);
  }, [tapped, arrived, router]);
}

/** Not "active" isn't enough to know: at first the phone doesn't say. */
const putAway = () => AppState.currentState === "background" || AppState.currentState === "inactive";

const pathOf = (route: Href | null) => (route ? String(route).split("?")[0] : null);

/** How long a request has to be on the screen to count as seen. */
const LOOK_MS = 1000;

/**
 * Tells guests that a host has looked at their request. Give it the list and
 * pass `onViewableItemsChanged` on. A list that is scrolled past isn't read.
 */
export function useMarkSeen<T extends { id: string; status: string; seenAt: number | null }>(list: T[]) {
  const latest = useRef(list);
  latest.current = list;
  const onScreen = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const told = useRef(new Set<string>());

  const look = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (putAway()) return;
      for (const index of onScreen.current) {
        const request = latest.current[index];
        if (!request || request.status !== "pending" || request.seenAt || told.current.has(request.id)) continue;
        told.current.add(request.id);
        getApi()
          .markRequestSeen(request.id)
          .catch((e) => {
            told.current.delete(request.id);
            reportError(e, "marking a request seen");
          });
      }
    }, LOOK_MS);
  }, []);

  // Someone was let in, and the next one moved up into the same place.
  const ids = list.map((r) => r.id).join();
  useEffect(look, [ids, look]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return useCallback(
    ({ viewableItems }: { viewableItems: { index: number | null }[] }) => {
      onScreen.current = viewableItems.flatMap(({ index }) => (index === null ? [] : [index]));
      look();
    },
    [look],
  );
}
