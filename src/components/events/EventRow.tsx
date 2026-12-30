import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { pluralize } from "@/utils/format";
import { AnimatedPressable, AppText } from "@/components/ui";
import { EventStateBadge } from "./EventStateBadge";
import { Windows } from "./GuestMeter";
import { PartyPhoto } from "./PartyPhoto";

/** Compact row used in profile lists, dashboards, search and on the map. */
export function EventRow({
  event,
  right,
}: {
  event: TipsyEvent;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const over = ["ended", "cancelled"].includes(deriveEventState(event));

  return (
    <AnimatedPressable
      pressScale={1}
      pressOpacity={0.6}
      onPress={() => router.push(`/event/${event.id}`)}
      className="flex-row items-center gap-3.5 py-1.5"
    >
      <PartyPhoto
        category={event.category}
        coverUrl={event.coverUrl}
        width={96}
        height={72}
        style={{ borderRadius: 12 }}
      />
      <View className="flex-1 gap-1">
        <AppText variant="subheading" numberOfLines={2}>
          {event.title}
        </AppText>
        <AppText variant="caption" numberOfLines={2}>
          {eventDate(event.startsAt, event.timezone)}, {event.location.approx.areaLabel}
        </AppText>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <EventStateBadge event={event} />
          <AppText variant="caption">
            {over
              ? `${pluralize(event.counts.approved, "was", "were")} there`
              : `${event.counts.approved} of ${event.capacity} going`}
          </AppText>
          {over ? null : <Windows event={event} count={5} size={7} />}
        </View>
      </View>
      {right}
    </AnimatedPressable>
  );
}
