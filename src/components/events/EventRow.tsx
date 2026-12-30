import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { PartyDoor } from "@/components/door/PartyDoor";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { AnimatedPressable, AppText } from "@/components/ui";
import { EventStateBadge } from "./EventStateBadge";

/** Compact row used in profile lists, dashboards, search and on the map. */
export function EventRow({
  event,
  right,
}: {
  event: TipsyEvent;
  right?: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <AnimatedPressable
      pressScale={1}
      pressOpacity={0.6}
      onPress={() => router.push(`/event/${event.id}`)}
      className="flex-row items-center gap-3.5 py-1.5"
    >
      <PartyDoor
        category={event.category}
        coverUrl={event.coverUrl}
        live={deriveEventState(event) === "live"}
        width={56}
        height={78}
      />
      <View className="flex-1 gap-1">
        <AppText variant="subheading" numberOfLines={2}>
          {event.title}
        </AppText>
        <AppText variant="caption" numberOfLines={2}>
          {eventDate(event.startsAt, event.timezone)}, {event.location.approx.areaLabel}
        </AppText>
        <EventStateBadge
          event={event}
          fallback={
            <AppText variant="caption">
              {event.counts.approved} of {event.capacity} going
            </AppText>
          }
        />
      </View>
      {right}
    </AnimatedPressable>
  );
}
