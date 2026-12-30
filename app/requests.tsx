import React from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { EventRequest } from "@/types/models";
import { useMyRequests } from "@/hooks/useEvents";
import { getApi } from "@/services/api";
import { fromNow, eventDate } from "@/utils/datetime";
import { safeMediaUrl } from "@/utils/mediaUrl";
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
      className="flex-row gap-3 rounded-lg border border-line bg-surface p-3"
    >
      <View className="h-20 w-20 overflow-hidden rounded-md bg-sunken">
        {safeMediaUrl(event?.coverUrl) ? (
          <Image
            source={{ uri: safeMediaUrl(event?.coverUrl)! }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        ) : isPending ? (
          <Skeleton className="h-full w-full" />
        ) : null}
      </View>
      <View className="flex-1 gap-1.5">
        <View className="flex-row items-center justify-between gap-2">
          <Badge
            label={
              request.status === "pending"
                ? "Waiting for host"
                : request.status === "approved"
                  ? "You're in 🎉"
                  : request.status === "blocked"
                    ? "Blocked"
                    : "Declined"
            }
            tone={
              request.status === "pending"
                ? "warning"
                : request.status === "approved"
                  ? "success"
                  : "danger"
            }
          />
          <AppText variant="micro">{fromNow(request.createdAt)}</AppText>
        </View>
        <AppText variant="bodySemibold" numberOfLines={1}>
          {event?.title ?? (isPending ? "Loading…" : "This party isn't here anymore")}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {event
            ? `${eventDate(event.startsAt, event.timezone)} · ${event.location.approx.areaLabel}`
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
              emoji="🎟️"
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
