import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { AnimatedPressable, AppText, Badge } from "@/components/ui";

/** Compact horizontal row used in profile lists, dashboards, search. */
export function EventRow({
  event,
  right,
}: {
  event: TipsyEvent;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const state = deriveEventState(event);
  const cat = categoryMeta(event.category);

  return (
    <AnimatedPressable
      pressScale={0.98}
      onPress={() => router.push(`/event/${event.id}`)}
      className="flex-row items-center gap-3 rounded-lg border border-line bg-surface p-3"
    >
      <View className="h-16 w-16 overflow-hidden rounded-md">
        {safeMediaUrl(event.coverUrl) ? (
          <Image
            source={{ uri: safeMediaUrl(event.coverUrl)! }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            recyclingKey={event.id}
          />
        ) : (
          <LinearGradient
            colors={cat.gradient}
            style={{ width: "100%", height: "100%" }}
          />
        )}
      </View>
      <View className="flex-1 gap-1">
        <AppText variant="bodySemibold" numberOfLines={1}>
          {event.title}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {eventDate(event.startsAt, event.timezone)} · {event.location.approx.areaLabel}
        </AppText>
        <View className="flex-row items-center gap-2">
          {state === "live" ? (
            <Badge label="Live" tone="live" dot />
          ) : state === "ended" ? (
            <Badge label="Ended" tone="neutral" />
          ) : state === "cancelled" ? (
            <Badge label="Cancelled" tone="danger" />
          ) : state === "full" ? (
            <Badge label="Full" tone="warning" />
          ) : (
            <Badge label={`${cat.emoji} ${cat.label}`} tone="brand" />
          )}
          <AppText variant="micro">
            {event.counts.approved}/{event.capacity} going
          </AppText>
        </View>
      </View>
      {right}
    </AnimatedPressable>
  );
}
