import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getApi } from "@/services/api";
import type {
  CreateEventInput,
  DiscoveryFilters,
} from "@/services/api";
import type {
  EventMember,
  EventRequest,
  TipsyEvent,
} from "@/types/models";
import { useLocationStore } from "@/store/locationStore";
import { useMyUserId } from "@/store/authStore";
import { useSubscription } from "./useSubscription";

export const eventKeys = {
  discovery: (filters: DiscoveryFilters, coords: unknown) =>
    ["events", "discovery", filters, coords] as const,
  featured: ["events", "featured"] as const,
  detail: (id: string) => ["events", "detail", id] as const,
  hostedBy: (userId: string) => ["events", "hosted", userId] as const,
  attending: (userId: string) => ["events", "attending", userId] as const,
};

export function useDiscoveryEvents(filters: DiscoveryFilters) {
  const coords = useLocationStore((s) => s.coords);
  return useQuery({
    queryKey: eventKeys.discovery(filters, coords),
    queryFn: () => getApi().listDiscoveryEvents(coords, filters),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}

export function useFeaturedEvents() {
  const coords = useLocationStore((s) => s.coords);
  return useQuery({
    queryKey: eventKeys.featured,
    queryFn: () => getApi().listFeaturedEvents(coords),
    staleTime: 120_000,
  });
}

/** Live event document (realtime). */
export function useEvent(eventId: string | undefined) {
  const { data, loading } = useSubscription<TipsyEvent | null>(
    eventId ? (cb) => getApi().subscribeEvent(eventId, cb) : null,
    [eventId],
  );
  return { event: data ?? null, loading };
}

export function useHostedEvents(userId: string | undefined) {
  return useQuery({
    queryKey: eventKeys.hostedBy(userId ?? "anon"),
    queryFn: () => getApi().listEventsHostedBy(userId!),
    enabled: !!userId,
  });
}

export function useAttendingEvents(userId: string | undefined) {
  return useQuery({
    queryKey: eventKeys.attending(userId ?? "anon"),
    queryFn: () => getApi().listEventsAttending(userId!),
    enabled: !!userId,
  });
}

export function useEventMembers(eventId: string | undefined) {
  const { data, loading } = useSubscription<EventMember[]>(
    eventId ? (cb) => getApi().subscribeMembers(eventId, cb) : null,
    [eventId],
  );
  return { members: data ?? [], loading };
}

export function useEventRequests(eventId: string | undefined) {
  const { data, loading } = useSubscription<EventRequest[]>(
    eventId ? (cb) => getApi().subscribeEventRequests(eventId, cb) : null,
    [eventId],
  );
  return { requests: data ?? [], loading };
}

export function useMyRequests() {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<EventRequest[]>(
    userId ? (cb) => getApi().subscribeMyRequests(userId, cb) : null,
    [userId],
  );
  return { requests: data ?? [], loading };
}

/** My request for one event (derived from the realtime list). */
export function useMyRequestFor(eventId: string | undefined) {
  const { requests, loading } = useMyRequests();
  return {
    request: eventId
      ? (requests.find((r) => r.eventId === eventId) ?? null)
      : null,
    loading,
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
      patch: Partial<CreateEventInput> & { status?: TipsyEvent["status"] },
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
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      message,
      plusOnes,
    }: {
      message: string | null;
      plusOnes: number;
    }) => getApi().requestToJoin(eventId, userId!, message, plusOnes),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useCancelJoinRequest(eventId: string) {
  const userId = useMyUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => getApi().cancelJoinRequest(eventId, userId!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useRespondToRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      decision,
    }: {
      requestId: string;
      decision: "approved" | "rejected" | "blocked";
    }) => getApi().respondToRequest(requestId, decision),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}
