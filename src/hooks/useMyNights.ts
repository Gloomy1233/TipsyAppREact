import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { TipsyEvent } from "@/types/models";
import { byStart } from "@/utils/eventFilters";
import { deriveEventState } from "@/utils/eventState";
import { useAttendingEvents, useHostedEvents, useMyRequests } from "./useEvents";

/** What I am to a party that is still to come: its host, on the list, or waiting for an answer. */
export interface MyNight {
  event: TipsyEvent;
  as: "host" | "guest" | "waiting";
}

/** Asked parties are looked up one by one, so not all of them. */
const MOST_ASKED = 12;

/** Everything I have to do with that isn't over: live first, then the next one. */
export function useMyNights() {
  const userId = useMyUserId() ?? undefined;
  const hosted = useHostedEvents(userId);
  const attending = useAttendingEvents(userId);
  const { requests, loading, error, retry } = useMyRequests();
  const asked = useMemo(
    () => requests.filter((r) => r.status === "pending").slice(0, MOST_ASKED),
    [requests],
  );
  const waiting = useQueries({
    queries: asked.map((r) => ({
      queryKey: ["events", "detail-lite", r.eventId],
      queryFn: () => getApi().getEvent(r.eventId),
      staleTime: 120_000,
    })),
    combine: (results) => ({
      events: results.flatMap((r) => (r.data ? [r.data] : [])),
      loading: results.some((r) => r.isLoading),
    }),
  });

  const nights = useMemo<MyNight[]>(() => {
    const mine = new Map<string, MyNight>();
    const add = (as: MyNight["as"], events: TipsyEvent[] = []) =>
      events.forEach((event) => {
        const over = ["ended", "cancelled"].includes(deriveEventState(event));
        if (!over && !mine.has(event.id)) mine.set(event.id, { event, as });
      });
    add("host", hosted.data);
    add("guest", attending.data);
    add("waiting", waiting.events);
    return [...mine.values()].sort((a, b) => byStart(a.event, b.event));
  }, [hosted.data, attending.data, waiting.events]);

  return {
    nights,
    /** Asked something, ever. */
    hasAsked: requests.length > 0,
    loading: hosted.isLoading || attending.isLoading || loading || waiting.loading,
    error: hosted.error ?? attending.error ?? error,
    retry: () => {
      hosted.refetch();
      attending.refetch();
      if (error) retry();
    },
  };
}
