import React, { useEffect, useMemo } from "react";
import { ScrollView, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { Bell, Inbox, Search } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMyProfile } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import { useDiscoveryEvents, useFeaturedEvents, useMyRequests } from "@/hooks/useEvents";
import { useNotifications } from "@/hooks/useSocial";
import { useTheme } from "@/theme/ThemeProvider";
import { deriveEventState } from "@/utils/eventState";
import { pluralize } from "@/utils/format";
import type { TipsyEvent } from "@/types/models";
import { EventCard } from "@/components/events/EventCard";
import { LocationNotice } from "@/components/events/LocationNotice";
import { StoryRail } from "@/components/social/StoryRail";
import {
  AnimatedPressable,
  AppText,
  EmptyState,
  EventCardSkeleton,
  IconButton,
  LoadError,
} from "@/components/ui";

/** "Nearby" for someone who hasn't chosen a distance. */
const NEARBY_KM = 100;

type Row =
  | { type: "heading"; key: string; title: string; live?: boolean }
  | { type: "event"; key: string; event: TipsyEvent }
  | { type: "featured"; key: string; events: TipsyEvent[] };

const eventRow = (event: TipsyEvent): Row => ({ type: "event", key: event.id, event });

function HomeRow({ row }: { row: Row }) {
  const router = useRouter();
  if (row.type === "event") {
    return (
      <View className="px-5 pb-4">
        <EventCard event={row.event} />
      </View>
    );
  }
  if (row.type === "heading") {
    return (
      <View className="flex-row items-center gap-2 px-5 pb-3 pt-3">
        {row.live && <View className="h-2 w-2 rounded-full bg-live" />}
        <AppText variant="heading">{row.title}</AppText>
      </View>
    );
  }
  return (
    <View className="pb-4 pt-3">
      <View className="mb-3 flex-row items-center justify-between px-5">
        <AppText variant="heading">Featured</AppText>
        <AnimatedPressable onPress={() => router.push("/(tabs)/explore")}>
          <AppText variant="captionMedium" className="text-brand">
            See all
          </AppText>
        </AnimatedPressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerClassName="gap-4 px-5"
      >
        {row.events.map((e) => (
          <EventCard key={e.id} event={e} hero />
        ))}
      </ScrollView>
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const me = useMyProfile();
  const { palette } = useTheme();
  const refreshLocation = useLocationStore((s) => s.refresh);
  const { unreadCount } = useNotifications();
  const { requests } = useMyRequests();

  const featured = useFeaturedEvents();
  const nearby = useDiscoveryEvents({ maxDistanceKm: NEARBY_KM });
  // Nothing around: show what there is, and say it's further away.
  const quiet = nearby.isSuccess && !nearby.isPlaceholderData && nearby.events.length === 0;
  const anywhere = useDiscoveryEvents({ maxDistanceKm: 0 }, quiet);
  const shown = quiet ? anywhere : nearby;

  useEffect(() => {
    refreshLocation();
  }, [refreshLocation]);

  const rows = useMemo<Row[]>(() => {
    const isLive = (e: TipsyEvent) => deriveEventState(e) === "live";
    const live = shown.events.filter(isLive);
    const upcoming = shown.events.filter((e) => !isLive(e));
    const special = (featured.data ?? []).filter((e) => !isLive(e));
    return [
      ...(live.length
        ? [{ type: "heading", key: "live", title: "Live now", live: true } as const, ...live.map(eventRow)]
        : []),
      ...(special.length ? [{ type: "featured", key: "featured", events: special } as const] : []),
      ...(upcoming.length
        ? [
            {
              type: "heading",
              key: "soon",
              title: quiet ? "Further away" : "Happening soon",
            } as const,
            ...upcoming.map(eventRow),
          ]
        : []),
    ];
  }, [shown.events, featured.data, quiet]);

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const firstName = me?.displayName.split(" ")[0] ?? "you";
  const hour = new Date().getHours();
  const greeting =
    hour < 6 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Ready for tonight";

  const header = (
    <View className="pb-3">
      {/* Header */}
      <View className="flex-row items-center gap-3 px-5 pb-4">
        <View className="flex-1">
          <AppText variant="caption">{greeting},</AppText>
          <AppText variant="title">{firstName} 🥂</AppText>
        </View>
        <IconButton onPress={() => router.push("/search")}>
          <Search size={20} color={palette.ink} />
        </IconButton>
        <View className="relative">
          <IconButton onPress={() => router.push("/notifications")}>
            <Bell size={20} color={palette.ink} />
          </IconButton>
          {unreadCount > 0 && (
            <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-live px-1 border-2 border-app">
              <AppText variant="micro" className="text-white font-sans-semibold">
                {unreadCount > 9 ? "9+" : unreadCount}
              </AppText>
            </View>
          )}
        </View>
      </View>

      {/* Stories */}
      <StoryRail />

      {/* Pending requests strip */}
      {pendingCount > 0 && (
        <AnimatedPressable
          onPress={() => router.push("/requests")}
          className="mx-5 mt-4 flex-row items-center gap-3 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3"
        >
          <Inbox size={18} color={palette.warning} />
          <AppText variant="captionMedium" className="flex-1 text-ink">
            {pluralize(pendingCount, "request")} waiting for a host
          </AppText>
          <AppText variant="captionMedium" className="text-warning">
            View
          </AppText>
        </AnimatedPressable>
      )}

      <LocationNotice className="mt-4 px-5" />
    </View>
  );

  return (
    <View className="flex-1 bg-app">
      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) => <HomeRow row={item} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 120 }}
        refreshing={shown.isRefetching}
        onRefresh={() => {
          featured.refetch();
          nearby.refetch();
        }}
        ListHeaderComponent={header}
        ListFooterComponent={
          shown.events.length > 0 ? null : shown.error ? (
            <LoadError error={shown.error} onRetry={shown.refetch} />
          ) : shown.isLoading || !shown.isSuccess ? (
            <View className="gap-4 px-5">
              <EventCardSkeleton />
              <EventCardSkeleton />
            </View>
          ) : (
            <EmptyState
              emoji="🌃"
              title="Quiet night… for now"
              message="No parties coming up yet. Someone has to start one."
              actionTitle="Host something"
              onAction={() => router.push("/event/new")}
            />
          )
        }
      />
    </View>
  );
}
