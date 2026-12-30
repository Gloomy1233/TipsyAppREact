import React, { memo } from "react";
import { View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import type { TipsyEvent } from "@/types/models";
import { Icon, type IconName } from "@/components/icons/Icon";
import { categoryMeta } from "@/constants/events";
import { paintClass } from "@/theme/palette";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { deriveEventState } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { distanceKm, formatDistance } from "@/utils/geo";
import { formatPrice } from "@/utils/format";
import { useLocationStore } from "@/store/locationStore";
import { AnimatedPressable, AppText, Avatar, Badge, WallFade } from "@/components/ui";
import { cn } from "@/utils/cn";
import { EventStateBadge } from "./EventStateBadge";
import { GuestMeter } from "./GuestMeter";
import { PartyPhoto } from "./PartyPhoto";
import { copy } from "@/copy";

export interface EventCardProps {
  event: TipsyEvent;
  /** Not a party yet: shows the photo from this phone, and leads nowhere. */
  preview?: boolean;
}

/** How far the photo reaches down behind the words. */
const MELT = 76;
const SIDE = 20;

/**
 * A party's poster. The whole photo, which melts into the party's own color at
 * the bottom, where the name stands: so the name can be read on any photo.
 * Under it, who asks you in and how full it is.
 */
export const EventCard = memo(function EventCard({ event, preview = false }: EventCardProps) {
  const router = useRouter();
  const { palette } = useTheme();
  const glow = useGlow();
  const coords = useLocationStore((s) => (s.precise ? s.coords : null));
  const screen = useWindowDimensions();
  const state = deriveEventState(event);
  const cat = categoryMeta(event.category);
  const { areaLabel } = event.location.approx;
  const place = coords
    ? `${areaLabel}, ${formatDistance(distanceKm(coords, event.location.approx))}`
    : areaLabel;

  const width = Math.min(screen.width - 2 * SIDE, 560);
  // Photos are three by two.
  const height = Math.round(width / 1.5) + 20;
  const live = state === "live";

  const line = (icon: IconName, words: string, strong = false) => (
    <View className="flex-row items-center gap-1.5">
      <Icon name={icon} size={18} onPaint={!palette.isDark} />
      <AppText
        variant={strong ? "captionMedium" : "caption"}
        className={cn("shrink", strong ? "text-on-stage" : "text-on-stage-dim")}
        numberOfLines={1}
      >
        {words}
      </AppText>
    </View>
  );

  return (
    <AnimatedPressable
      pressScale={0.98}
      haptic="light"
      isStatus={preview}
      disabled={preview}
      onPress={() => router.push(`/event/${event.id}`)}
      className={cn(
        "rounded-lg border",
        live ? "border-live" : palette.glow ? paintClass[cat.paint].edge : "border-line",
      )}
      style={[{ width }, live ? glow("honey", 12) : glow(cat.paint, 5)]}
    >
      <View className="flex-1 overflow-hidden rounded-[17px]">
        <PartyPhoto
          category={event.category}
          coverUrl={event.coverUrl}
          width={width}
          height={height}
          sign={92}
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
          <View className={cn("rounded-xs bg-elevated px-2.5 py-1", !event.coverVideoUrl && "ml-auto")}>
            <AppText variant="micro" className="font-sans-semibold text-[13px] leading-[17px] text-ink">
              {formatPrice(event.entry.price, event.entry.currency)}
            </AppText>
          </View>
        </View>

        <View style={{ height: MELT, marginTop: -MELT }}>
          <WallFade color={palette.stage[cat.paint]} />
        </View>
        <View className={cn("flex-1 px-4 pb-3.5", paintClass[cat.paint].stage)}>
          <View style={{ marginTop: -26 }} className="gap-2">
            <AppText
              variant="title"
              className="text-on-stage"
              glow={palette.glow ? cat.paint : null}
              numberOfLines={2}
              accessibilityRole="text"
            >
              {event.title}
            </AppText>
            <View className="gap-1">
              {line("calendar", eventDate(event.startsAt, event.timezone), true)}
              {line("place", place)}
            </View>
          </View>
        </View>

        <View className="flex-row items-center gap-2.5 bg-surface px-4 py-2.5">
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
                <Icon name="star" size={14} />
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
