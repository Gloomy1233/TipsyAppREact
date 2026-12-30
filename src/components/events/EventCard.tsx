import React, { memo } from "react";
import { View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { PartyDoor } from "@/components/door/PartyDoor";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { paintClass } from "@/theme/palette";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { distanceKm, formatDistance } from "@/utils/geo";
import { formatPrice } from "@/utils/format";
import { useLocationStore } from "@/store/locationStore";
import { AnimatedPressable, AppText, Avatar, Trait } from "@/components/ui";
import { cn } from "@/utils/cn";
import { EventStateBadge } from "./EventStateBadge";

export interface EventCardProps {
  event: TipsyEvent;
  /** The tall one, for the featured row. */
  hero?: boolean;
}

/**
 * A party seen from the street: its door stands on a wall in its own color.
 * The name is on the wall, never on the photo, so it can always be read.
 */
export const EventCard = memo(function EventCard({ event, hero = false }: EventCardProps) {
  const router = useRouter();
  const coords = useLocationStore((s) => (s.precise ? s.coords : null));
  const { width } = useWindowDimensions();
  const live = deriveEventState(event) === "live";
  const cat = categoryMeta(event.category);
  const place = coords
    ? `${event.location.approx.areaLabel}, ${formatDistance(distanceKm(coords, event.location.approx))}`
    : event.location.approx.areaLabel;

  const what = (
    <>
      <EventStateBadge event={event} fallback={<Trait icon={cat.icon} label={cat.label} />} />
      <AppText variant={hero ? "title" : "heading"} numberOfLines={hero ? 2 : 3} accessibilityRole="text">
        {event.title}
      </AppText>
      <View>
        <AppText variant="captionMedium" className="text-ink">
          {eventDate(event.startsAt, event.timezone)}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {place}
        </AppText>
      </View>
    </>
  );
  const who = (
    <View className="flex-row items-center gap-2">
      <Avatar uri={event.host.avatarUrl} name={event.host.displayName} size="xs" />
      <AppText variant="caption" className="flex-1" numberOfLines={1}>
        {event.host.displayName}
      </AppText>
      <AppText variant="captionMedium" className="text-ink">
        {formatPrice(event.entry.price, event.entry.currency)}
      </AppText>
    </View>
  );
  const press = {
    pressScale: 0.98,
    haptic: "light",
    onPress: () => router.push(`/event/${event.id}`),
  } as const;
  const wall = cn("overflow-hidden rounded-lg", paintClass[cat.paint].wash);

  if (hero) {
    const w = Math.min(width * 0.76, 340);
    return (
      <AnimatedPressable {...press} className={cn(wall, "gap-3 px-4 pb-4 pt-5")} style={{ width: w }}>
        <PartyDoor
          category={event.category}
          coverUrl={event.coverUrl}
          live={live}
          width={w - 32}
          height={(w - 32) * 0.92}
        />
        <View className="flex-1 gap-2">{what}</View>
        {who}
      </AnimatedPressable>
    );
  }
  const door = Math.min(132, width * 0.32);
  return (
    <AnimatedPressable {...press} className={cn(wall, "min-h-[208px] flex-row items-end gap-4 pl-4")}>
      <PartyDoor
        category={event.category}
        coverUrl={event.coverUrl}
        live={live}
        width={door}
        height={door * 1.42}
      />
      <View className="flex-1 justify-between gap-3 self-stretch py-4 pr-4">
        <View className="gap-2">{what}</View>
        {who}
      </View>
    </AnimatedPressable>
  );
});
