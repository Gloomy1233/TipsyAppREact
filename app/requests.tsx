import React from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { EventRequest } from "@/types/models";
import { useMyRequests } from "@/hooks/useEvents";
import { getApi } from "@/services/api";
import { fromNow, eventDate } from "@/utils/datetime";
import { Door } from "@/components/door/Door";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import {
  AnimatedPressable,
  AppText,
  Badge,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
  Skeleton,
} from "@/components/ui";

function RequestRow({ request }: { request: EventRequest }) {
  const router = useRouter();
  const { data: event, isPending } = useQuery({
    queryKey: ["events", "detail-lite", request.eventId],
    queryFn: () => getApi().getEvent(request.eventId),
    staleTime: 120_000,
  });

  return (
    <AnimatedPressable
      onPress={() => router.push(`/event/${request.eventId}`)}
      className="flex-row items-center gap-4 py-2"
    >
      <View className="w-24 items-center">
        {event ? (
          <PartyPhoto
            category={event.category}
            coverUrl={event.coverUrl}
            width={96}
            height={72}
            style={{ borderRadius: 12 }}
          />
        ) : isPending ? (
          <Skeleton className="h-[72px] w-24 rounded-[12px]" />
        ) : (
          <Door state="dark" size={52} />
        )}
      </View>
      <View className="flex-1 gap-1.5">
        <View className="flex-row items-center justify-between gap-2">
          <Badge
            label={
              request.status === "pending"
                ? "Waiting for host"
                : request.status === "approved"
                  ? "You're in"
                  : request.status === "blocked"
                    ? "Blocked"
                    : "Declined"
            }
            icon={
              request.status === "pending" ? "knock" : request.status === "approved" ? "doorOpen" : undefined
            }
            tone={
              request.status === "pending"
                ? "warning"
                : request.status === "approved"
                  ? "success"
                  : "neutral"
            }
          />
          <AppText variant="micro">{fromNow(request.createdAt)}</AppText>
        </View>
        <AppText variant="subheading" numberOfLines={2}>
          {event?.title ?? (isPending ? "Loading…" : "This party isn't here anymore")}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {event
            ? `${eventDate(event.startsAt, event.timezone)}, ${event.location.approx.areaLabel}`
            : ""}
        </AppText>
      </View>
    </AnimatedPressable>
  );
}

export default function MyRequests() {
  const router = useRouter();
  const { requests, loading, error, retry } = useMyRequests();
  const visible = requests.filter((r) => r.status !== "cancelled");

  return (
    <View className="flex-1 bg-app">
      <Header title="My requests" subtitle="Where you've asked to party" />
      <FlashList
        data={visible}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => (
          <View className="pb-3">
            <RequestRow request={item} />
          </View>
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 64 }}
        ListEmptyComponent={
          error ? (
            <LoadError error={error} onRetry={retry} />
          ) : loading ? (
            <>
              <RowSkeleton />
              <RowSkeleton />
            </>
          ) : (
            <EmptyState
              icon="ticket"
              title="No requests yet"
              message="Find a party you like and ask for a spot. You'll follow it here."
              actionTitle="Explore parties"
              onAction={() => router.push("/(tabs)/explore")}
            />
          )
        }
      />
    </View>
  );
}
