import React, { useMemo } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClipPager, type Reel } from "@/components/clips/ClipPager";
import { EventStateBadge } from "@/components/events/EventStateBadge";
import { AppText, Avatar, Badge, Button, EmptyState, IconButton, LoadError, Skeleton } from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { categoryMeta } from "@/constants/events";
import { copy } from "@/copy";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { useMyUserId } from "@/store/authStore";
import { ForceTheme } from "@/theme/ThemeProvider";
import type { TipsyEvent } from "@/types/models";
import { whenOf } from "@/utils/datetime";
import { isEventHost, placesLeft } from "@/utils/eventState";
import { formatPrice } from "@/utils/format";
import { goBack } from "@/utils/goBack";

type Party = Reel & { event: TipsyEvent };
const NEARBY_KM = 100;

/** What decides whether you go: what it is, when, where, whose, and for how much. */
function Words({ event }: { event: TipsyEvent }) {
  const router = useRouter();
  const kind = categoryMeta(event.category);
  const left = placesLeft(event);
  return (
    <View className="gap-3 px-5 pb-4">
      <View className="flex-row flex-wrap gap-1.5">
        <Badge label={kind.label} icon={kind.icon} paint={kind.paint} />
        <EventStateBadge event={event} />
      </View>
      <AppText variant="title" className="text-white" numberOfLines={3}>
        {event.title}
      </AppText>
      <AppText variant="bodyMedium" className="text-white">
        {[whenOf(event), event.location.approx.areaLabel].join(", ")}
      </AppText>
      <View className="flex-row items-center gap-3">
        <Avatar uri={event.host.avatarUrl} name={event.host.displayName} size="sm" verified={event.host.isVerified} />
        <AppText variant="captionMedium" className="flex-1 text-white" numberOfLines={1}>
          {event.host.displayName}
        </AppText>
        <AppText variant="captionMedium" className="text-white">
          {[formatPrice(event.entry.price, event.entry.currency), left > 0 ? copy.clips.places(left) : copy.eventStateBadge.full].join(", ")}
        </AppText>
      </View>
      <Button title={copy.clips.seeTheParty} size="lg" fullWidth onPress={() => router.push(`/event/${event.id}`)} />
    </View>
  );
}

/** Parties around me, one at a time. For who doesn't want to compare lists. */
function Swipe() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  const insets = useSafeAreaInsets();
  const userId = useMyUserId();
  const near = useDiscoveryEvents({ maxDistanceKm: NEARBY_KM });
  const quiet = near.isSuccess && !near.isPlaceholderData && near.events.length === 0;
  const anywhere = useDiscoveryEvents({ maxDistanceKm: 0 }, quiet);
  const found = quiet ? anywhere : near;
  const parties = useMemo<Party[]>(
    () =>
      found.events
        // Nobody asks for a spot at their own party.
        .filter((event) => !isEventHost(event, userId))
        .map((event) => ({ id: event.id, photo: event.coverUrl, video: event.coverVideoUrl, category: event.category, event })),
    [found.events, userId],
  );
  return (
    <View className="flex-1 bg-app">
      {parties.length > 0 ? (
        <ClipPager reels={parties} startId={start} bottom={insets.bottom + 8}>
          {({ event }) => <Words event={event} />}
        </ClipPager>
      ) : found.error ? (
        <View className="flex-1 justify-center">
          <LoadError error={found.error} onRetry={found.refetch} />
        </View>
      ) : found.isSuccess ? (
        <View className="flex-1 justify-center">
          <EmptyState icon="explore" title={copy.home.quietNightForNow} message={copy.home.noPartiesComingUp} />
        </View>
      ) : (
        <Skeleton className="flex-1 rounded-none" />
      )}
      <View pointerEvents="box-none" className="absolute inset-x-4 flex-row items-center gap-3" style={{ top: insets.top + 8 }}>
        <IconButton icon="back" label={copy.common.back} look="glass" onPress={goBack} />
        <AppText variant="subheading" className="flex-1 text-white">
          {copy.clips.partiesNearYou}
        </AppText>
      </View>
    </View>
  );
}

export default function PartyClips() {
  return (
    <ForceTheme name="dark">
      <ClockBar style="light" />
      <Swipe />
    </ForceTheme>
  );
}
