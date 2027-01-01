import React, { memo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useFrame } from "@/hooks/useFrame";
import type { TipsyEvent } from "@/types/models";
import { Icon } from "@/components/icons/Icon";
import { categoryMeta } from "@/constants/events";
import { useGlow, useMaterial, useTheme } from "@/theme/ThemeProvider";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { distanceKm, formatDistance } from "@/utils/geo";
import { formatPrice } from "@/utils/format";
import { useLocationStore } from "@/store/locationStore";
import { AnimatedPressable, AppText, Avatar, Badge } from "@/components/ui";
import { cn } from "@/utils/cn";
import { EventStateBadge } from "./EventStateBadge";
import { GuestMeter } from "./GuestMeter";
import { PartyPhoto } from "./PartyPhoto";
import { copy } from "@/copy";

export interface EventCardProps {
  event: TipsyEvent;
  /** Not a party yet: shows the photo from this phone, and leads nowhere. */
  preview?: boolean;
  /** In a grid. Otherwise as wide as the page. */
  width?: number;
}

const SIDE = 20;

/**
 * A party in a list: its whole photo, and under it, on the card itself, what it
 * is, when, where, who asks you in and how full it is.
 */
export const EventCard = memo(function EventCard({ event, preview = false, width: given }: EventCardProps) {
  const router = useRouter();
  const { palette } = useTheme();
  const material = useMaterial();
  const glow = useGlow();
  const coords = useLocationStore((s) => (s.precise ? s.coords : null));
  const screen = useFrame();
  const state = deriveEventState(event);
  const cat = categoryMeta(event.category);
  const { areaLabel } = event.location.approx;
  const place = coords
    ? `${areaLabel}, ${formatDistance(distanceKm(coords, event.location.approx))}`
    : areaLabel;

  const width = given ?? Math.min(screen.width - 2 * SIDE, 560);
  const live = state === "live";
  // Photos are three by two, less the rim of the card.
  const inner = width - 2;

  return (
    <AnimatedPressable
      pressScale={0.98}
      haptic="light"
      isStatus={preview}
      disabled={preview}
      onPress={() => router.push(`/event/${event.id}`)}
      className={cn("rounded-lg border bg-surface", live && palette.glow ? "border-live" : "border-edge")}
      style={[{ width }, palette.lift, live && glow("honey", 8)]}
    >
      <View className="overflow-hidden rounded-[15px]">
        <PartyPhoto
          category={event.category}
          coverUrl={event.coverUrl}
          width={inner}
          height={Math.round(inner / 1.6)}
          seed={event.id}
          local={preview}
        />
        <View className="absolute inset-x-3 top-3 flex-row flex-wrap items-start gap-1.5">
          <Badge label={cat.label} icon={cat.icon} paint={cat.paint} />
          <EventStateBadge event={event} />
          {event.coverVideoUrl ? (
            <View
              accessible
              accessibilityLabel={copy.eventCard.hasAVideo}
              className="ml-auto h-[25px] w-[30px] items-center justify-center rounded-xs bg-elevated"
            >
              <Icon name="play" size={15} />
            </View>
          ) : null}
        </View>

        <View className="gap-1 px-4 pb-3 pt-3.5">
          <View className="flex-row items-start gap-3">
            <AppText
              variant={material ? "heading" : "title"}
              className={cn("flex-1", !material && "text-[30px] leading-[32px]")}
              numberOfLines={2}
              accessibilityRole="text"
            >
              {event.title}
            </AppText>
            <AppText variant="bodySemibold" className={cn("pt-0.5", event.entry.price ? "text-ink" : "text-success")}>
              {formatPrice(event.entry.price, event.entry.currency)}
            </AppText>
          </View>
          <AppText variant="captionMedium" className={live ? "text-live" : "text-brand"} numberOfLines={1}>
            {eventDate(event.startsAt, event.timezone)}
          </AppText>
          <AppText variant="caption" numberOfLines={1}>
            {place}
          </AppText>
        </View>

        <View className="mx-4 h-px bg-line" />
        <View className="flex-row items-center gap-2.5 px-4 py-3">
          <Avatar uri={event.host.avatarUrl} name={event.host.displayName} size="sm" verified={event.host.isVerified} />
          <View className="flex-1">
            <AppText variant="captionMedium" className="text-ink" numberOfLines={1}>
              {event.host.displayName}
            </AppText>
            {event.host.rating > 0 ? (
              <View
                accessible
                accessibilityLabel={copy.eventCard.rated(event.host.rating.toFixed(1))}
                className="flex-row items-center gap-1"
              >
                <Icon name="star" size={14} active />
                <AppText variant="caption">{event.host.rating.toFixed(1)}</AppText>
              </View>
            ) : (
              <AppText variant="caption">{copy.eventCard.newHost}</AppText>
            )}
          </View>
          <GuestMeter event={event} over={state === "ended" || state === "cancelled"} cancelled={state === "cancelled"} />
        </View>
      </View>
    </AnimatedPressable>
  );
});
