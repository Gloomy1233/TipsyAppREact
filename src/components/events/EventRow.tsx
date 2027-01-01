import React from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { AnimatedPressable, AppText } from "@/components/ui";
import { EventStateBadge } from "./EventStateBadge";
import { Windows } from "./GuestMeter";
import { PartyPhoto } from "./PartyPhoto";
import { copy } from "@/copy";

/** Compact row used in profile lists, dashboards, search and on the map. */
export function EventRow({
  event,
  right,
  note,
  to,
}: {
  event: TipsyEvent;
  /** Next to the row, not in it: a button inside a button can't be reached by a screen reader. */
  right?: React.ReactNode;
  /** In place of how full it is. */
  note?: string;
  /** Leads somewhere other than the party's page. */
  to?: Href;
}) {
  const router = useRouter();
  const over = ["ended", "cancelled"].includes(deriveEventState(event));

  const crowd =
    note ??
    (over
      ? copy.eventRow.there(event.counts.approved)
      : copy.eventRow.ofGoing(event.counts.approved, event.capacity));

  return (
    <View className="flex-row items-center gap-3">
      <AnimatedPressable
        pressScale={1}
        pressOpacity={0.6}
        onPress={() => router.push(to ?? `/event/${event.id}`)}
        className="flex-1 flex-row items-center gap-3.5 py-1.5"
      >
        <PartyPhoto
          category={event.category}
          seed={event.id}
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
            <AppText variant="caption">{crowd}</AppText>
            {over || note ? null : <Windows event={event} width={48} size={5} />}
          </View>
        </View>
      </AnimatedPressable>
      {right}
    </View>
  );
}
