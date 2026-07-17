import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { CalendarDays, MapPin, Users } from "lucide-react-native";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { deriveEventState, stateLabel } from "@/utils/eventState";
import { eventDate } from "@/utils/datetime";
import { distanceKm, formatDistance } from "@/utils/geo";
import { formatPrice } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { useLocationStore } from "@/store/locationStore";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
} from "@/components/ui";

export interface EventCardProps {
  event: TipsyEvent;
  /** Full-bleed hero variant for the featured carousel. */
  hero?: boolean;
}

export function EventCard({ event, hero = false }: EventCardProps) {
  const router = useRouter();
  const { palette } = useTheme();
  const coords = useLocationStore((s) => s.coords);
  const { width } = useWindowDimensions();
  const state = deriveEventState(event);
  const cat = categoryMeta(event.category);
  const dist = formatDistance(distanceKm(coords, event.location.approx));

  const cardWidth = hero ? width * 0.82 : undefined;
  const imageHeight = hero ? 340 : 200;

  return (
    <AnimatedPressable
      pressScale={0.975}
      haptic="light"
      onPress={() => router.push(`/event/${event.id}`)}
      className="overflow-hidden rounded-xl border border-line bg-surface"
      style={[
        cardWidth ? { width: cardWidth } : null,
        {
          shadowColor: palette.shadow,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: palette.isDark ? 0.45 : 0.12,
          shadowRadius: 24,
          elevation: 7,
        },
      ]}
    >
      <View style={{ height: imageHeight }}>
        {safeMediaUrl(event.coverUrl) ? (
          <Image
            source={{ uri: safeMediaUrl(event.coverUrl)! }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            transition={200}
            recyclingKey={event.id}
          />
        ) : (
          <LinearGradient
            colors={cat.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: "100%", height: "100%" }}
          />
        )}
        <LinearGradient
          colors={["transparent", "rgba(5,5,15,0.55)", "rgba(5,5,15,0.92)"]}
          locations={[0.35, 0.72, 1]}
          className="absolute inset-0"
        />

        {/* Top row: state + entry */}
        <View className="absolute left-3 right-3 top-3 flex-row items-center justify-between">
          {state === "live" ? (
            <Badge label="Live now" tone="live" dot />
          ) : state === "startingSoon" ? (
            <Badge label="Starting soon" tone="warning" />
          ) : state === "full" ? (
            <Badge label="Full" tone="danger" />
          ) : state === "cancelled" ? (
            <Badge label="Cancelled" tone="danger" />
          ) : (
            <Badge label={`${cat.emoji} ${cat.label}`} tone="brand" />
          )}
          <View className="rounded-full bg-black/45 px-3 py-1.5 border border-white/15">
            <AppText variant="captionMedium" className="text-white">
              {formatPrice(event.entry.price, event.entry.currency)}
            </AppText>
          </View>
        </View>

        {/* Bottom overlay: title + meta */}
        <View className="absolute inset-x-0 bottom-0 gap-2 p-4">
          {state !== "live" && state !== "upcoming" ? null : null}
          <AppText
            variant={hero ? "title" : "heading"}
            className="text-white"
            numberOfLines={2}
          >
            {event.title}
          </AppText>
          <View className="flex-row items-center gap-3">
            <View className="flex-row items-center gap-1.5">
              <CalendarDays size={13} color="rgba(255,255,255,0.85)" />
              <AppText variant="captionMedium" className="text-white/85">
                {eventDate(event.startsAt)}
              </AppText>
            </View>
            <View className="flex-row items-center gap-1.5">
              <MapPin size={13} color="rgba(255,255,255,0.85)" />
              <AppText variant="captionMedium" className="text-white/85">
                {event.location.approx.areaLabel} · {dist}
              </AppText>
            </View>
          </View>
        </View>
      </View>

      {/* Footer: host + capacity */}
      <View className="flex-row items-center gap-3 px-4 py-3">
        <Avatar
          uri={event.host.avatarUrl}
          name={event.host.displayName}
          size="sm"
          verified={event.host.isVerified}
        />
        <View className="flex-1">
          <AppText variant="captionMedium" className="text-ink" numberOfLines={1}>
            {event.host.displayName}
          </AppText>
          <AppText variant="micro" numberOfLines={1}>
            @{event.host.handle}
            {event.host.rating > 0 ? `  ·  ★ ${event.host.rating.toFixed(1)}` : ""}
          </AppText>
        </View>
        <View className="flex-row items-center gap-1.5 rounded-full bg-sunken px-3 py-1.5">
          <Users size={13} color={palette.inkDim} />
          <AppText variant="captionMedium" className="text-ink-dim">
            {event.counts.approved}/{event.capacity}
          </AppText>
        </View>
        {stateLabel[state] === "Full" && null}
      </View>
    </AnimatedPressable>
  );
}
