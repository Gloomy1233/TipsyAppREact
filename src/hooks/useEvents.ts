import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApi } from "@/services/api";
import type { CreateEventInput, DiscoveryFilters, JoinExtras } from "@/services/api";
import type { EventMember, EventRequest, TipsyEvent } from "@/types/models";
import { useLocationStore } from "@/store/locationStore";
import { useMyUserId } from "@/store/authStore";
import { filterEvents } from "@/utils/eventFilters";
import { roundPoint } from "@/utils/geo";
import { useNotifications } from "./useSocial";
import { useSubscription } from "./useSubscription";

/** Stable, so hooks that depend on the list don't rerun until it loads. */
const NONE: never[] = [];

/**
 * Parties around here. Only the place and the distance ask the server; every
 * other filter works on the list that is already on the phone.
 */
export function useDiscoveryEvents(filters: DiscoveryFilters, enabled = true) {
  const coords = useLocationStore((s) => s.coords);
  const near = useMemo(() => roundPoint(coords), [coords]);
  const km = filters.maxDistanceKm ?? 0;
  const query = useQuery({
    queryKey: ["events", "discovery", km > 0 ? near : null, km],
    queryFn: () => getApi().listDiscoveryEvents(near, km),
    enabled,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
  const { data } = query;
  const events = useMemo(() => (data ? filterEvents(data, filters) : NONE), [data, filters]);
  return { ...query, events };
}

/** Live event document (realtime). Starts again when I'm let in or removed. */
export function useEvent(eventId: string | undefined, isMember?: boolean) {
  const { data, ...rest } = useSubscription<TipsyEvent | null>(
    eventId ? (cb, onError) => getApi().subscribeEvent(eventId, cb, onError) : null,
    [eventId, !!isMember],
    { keep: true },
  );
  // `keep` is for a change of membership, not for another party.
  return { event: data?.id === eventId ? data! : null, ...rest };
}

/** My own row on the guest list, or null when I'm not in. */
export function useMyMembership(eventId: string | undefined) {
  const userId = useMyUserId();
  const { data, ...rest } = useSubscription<EventMember | null>(
    eventId && userId
      ? (cb, onError) => getApi().subscribeMyMembership(eventId, userId, cb, onError)
      : null,
    [eventId, userId],
  );
  return { membership: data ?? null, ...rest };
}

export function useHostedEvents(userId: string | undefined) {
  return useQuery({
    queryKey: ["events", "hosted", userId ?? "anon"],
    queryFn: () => getApi().listEventsHostedBy(userId!),
    enabled: !!userId,
  });
}

export function useAttendingEvents(userId: string | undefined) {
  return useQuery({
    queryKey: ["events", "attending", userId ?? "anon"],
    queryFn: () => getApi().listEventsAttending(userId!),
    enabled: !!userId,
  });
}

/** The guest list. Only for people who are in: pass `inside` once that is known. */
export function useEventMembers(eventId: string | undefined, inside: boolean) {
  const { data, ...rest } = useSubscription<EventMember[]>(
    eventId && inside
      ? (cb, onError) => getApi().subscribeMembers(eventId, cb, onError)
      : null,
    [eventId, inside],
  );
  return { members: data ?? NONE, ...rest };
}

export function useEventRequests(eventId: string | undefined) {
  const { data, ...rest } = useSubscription<EventRequest[]>(
    eventId ? (cb, onError) => getApi().subscribeEventRequests(eventId, cb, onError) : null,
    [eventId],
  );
  return { requests: data ?? NONE, ...rest };
}

export function useMyRequests() {
  const userId = useMyUserId();
  const { data, ...rest } = useSubscription<EventRequest[]>(
    userId ? (cb, onError) => getApi().subscribeMyRequests(userId, cb, onError) : null,
    [userId],
  );
  return { requests: data ?? NONE, ...rest };
}

/** Keeps my own lists right when a host answers me, or someone asks to come to my party. Used once, by the tabs. */
export function useRefreshOnAnswer() {
  const qc = useQueryClient();
  const { requests } = useMyRequests();
  const { requests: asked, changes } = useNotifications();
  const mine = requests
    .filter((r) => r.status === "approved")
    .map((r) => r.eventId)
    .sort()
    .join();
  useEffect(() => {
    qc.invalidateQueries({ queryKey: ["events", "attending"] });
  }, [qc, mine, changes]);
  useEffect(() => {
    qc.invalidateQueries({ queryKey: ["events", "hosted"] });
  }, [qc, asked]);
}

/** My request for one event (derived from the realtime list). */
export function useMyRequestFor(eventId: string | undefined) {
  const { requests, ...rest } = useMyRequests();
  return {
    request: eventId
      ? (requests.find((r) => r.eventId === eventId) ?? null)
      : null,
    ...rest,
  };
}

export function useCreateEvent() {
  const qc = useQueryClient();
  const userId = useMyUserId();
  return useMutation({
    mutationFn: (input: CreateEventInput) =>
      getApi().createEvent(userId!, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useUpdateEvent(eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      patch: Partial<Omit<CreateEventInput, "previous">> & { status?: TipsyEvent["status"] },
    ) => getApi().updateEvent(eventId, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useCancelEvent(eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => getApi().cancelEvent(eventId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useRequestToJoin(eventId: string) {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: ({ message, plusOnes, ...extras }: { message: string | null; plusOnes: number } & JoinExtras) =>
      getApi().requestToJoin(eventId, userId!, message, plusOnes, extras),
  });
}

export function useCancelJoinRequest(eventId: string) {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: () => getApi().cancelJoinRequest(eventId, userId!),
  });
}

export function useRespondToRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      decision,
      withJob,
    }: {
      requestId: string;
      decision: "approved" | "rejected" | "blocked" | "released";
      withJob?: boolean;
    }) => getApi().respondToRequest(requestId, decision, { withJob }),
    // The numbers on the host's own lists. Nothing else shows them.
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events", "hosted"] }),
  });
}
