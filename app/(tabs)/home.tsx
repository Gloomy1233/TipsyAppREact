import React, { useEffect, useMemo } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EventCard } from "@/components/events/EventCard";
import { MyNights } from "@/components/events/MyNights";
import { LocationNotice, PlaceButton } from "@/components/places/LocationNotice";
import { StoryRail } from "@/components/social/StoryRail";
import {
  AppText,
  Button,
  EmptyState,
  EventCardSkeleton,
  IconButton,
  LoadError,
  SectionHeading,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { usePull } from "@/hooks/usePull";
import { useMyNights } from "@/hooks/useMyNights";
import { useNow } from "@/hooks/useNow";
import { useNotifications } from "@/hooks/useSocial";
import { isDemoBackend } from "@/services/api";
import { useAuthStore, useMyProfile } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import type { TipsyEvent } from "@/types/models";
import { byNight } from "@/utils/when";

/** "Nearby" for someone who hasn't chosen a distance. */
const NEARBY_KM = 100;

type Row =
  | { type: "heading"; key: string; title: string; live: boolean }
  | { type: "event"; key: string; event: TipsyEvent };

const greetingAt = (hour: number) =>
  hour < 6 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Ready for tonight";

/** The way out of the demo city, once you've seen it. */
function DemoEnd() {
  const leave = useAction(useAuthStore.getState().signOut);
  return (
    <View className="mx-5 mt-2 gap-3 rounded-lg bg-brand-soft p-5">
      <AppText variant="heading">That&apos;s the demo city</AppText>
      <AppText variant="caption" className="text-ink">
        The people and parties here are made up. With an account of your own you find the real ones.
      </AppText>
      <Button title="Leave the demo" variant="secondary" loading={leave.busy} onPress={() => leave.run()} />
    </View>
  );
}

/** What's on: first my own nights, then everyone else's, by the night they're on. */
export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const me = useMyProfile();
  const now = useNow();
  const refreshLocation = useLocationStore((s) => s.refresh);
  const { unreadCount } = useNotifications();
  const mine = useMyNights();

  const nearby = useDiscoveryEvents({ maxDistanceKm: NEARBY_KM });
  // Nothing around: show what there is, and say it's further away.
  const quiet = nearby.isSuccess && !nearby.isPlaceholderData && nearby.events.length === 0;
  const anywhere = useDiscoveryEvents({ maxDistanceKm: 0 }, quiet);
  const shown = quiet ? anywhere : nearby;

  const pull = usePull(() => {
    mine.retry();
    return shown.refetch();
  });

  useEffect(() => {
    refreshLocation();
  }, [refreshLocation]);

  const rows = useMemo<Row[]>(() => {
    // Mine have their door above.
    const known = new Set(mine.nights.map((n) => n.event.id));
    return byNight(shown.events.filter((e) => !known.has(e.id)), now).flatMap(({ key, title, events }) => [
      { type: "heading" as const, key, title, live: key === "live" },
      ...events.map((event) => ({ type: "event" as const, key: event.id, event })),
    ]);
  }, [shown.events, mine.nights, now]);

  const header = (
    <View className="gap-6 pb-5">
      <View className="flex-row items-center gap-2.5 px-5">
        <View className="flex-1 gap-0.5">
          <AppText variant="title" numberOfLines={2}>
            {greetingAt(new Date(now).getHours())}, {me?.displayName.split(" ")[0] ?? "you"}
          </AppText>
          <PlaceButton />
        </View>
        <IconButton icon="search" label="Search people and parties" onPress={() => router.push("/search")} />
        <IconButton icon="bell" label="Notifications" count={unreadCount} onPress={() => router.push("/notifications")} />
      </View>
      <MyNights {...mine} />
      <StoryRail />
      <LocationNotice className="px-5" />
      {quiet && rows.length > 0 ? (
        <AppText variant="caption" className="px-5">
          Nothing close by yet. These are further away.
        </AppText>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-app">
      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) =>
          item.type === "heading" ? (
            <SectionHeading title={item.title} icon={item.live ? "live" : undefined} className="px-5 pb-3 pt-2" />
          ) : (
            <View className="px-5 pb-4">
              <EventCard event={item.event} />
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 120 }}
        {...pull}
        // Below the clock.
        progressViewOffset={insets.top}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            {rows.length > 0 ? null : shown.error ? (
              <LoadError error={shown.error} onRetry={shown.refetch} />
            ) : shown.isLoading || !shown.isSuccess ? (
              <View className="gap-4 px-5">
                <EventCardSkeleton />
                <EventCardSkeleton />
              </View>
            ) : (
              <EmptyState
                icon="home"
                title="Quiet night, for now"
                message="No parties coming up yet. Someone has to start one."
                actionTitle="Host something"
                onAction={() => router.push("/event/new")}
              />
            )}
            {isDemoBackend() && shown.isSuccess ? <DemoEnd /> : null}
          </>
        }
      />
    </View>
  );
}
