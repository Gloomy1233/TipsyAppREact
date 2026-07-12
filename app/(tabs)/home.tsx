import React, { useEffect, useMemo } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Inbox, Search } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMyProfile } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import { useDiscoveryEvents, useFeaturedEvents, useMyRequests } from "@/hooks/useEvents";
import { useNotifications } from "@/hooks/useSocial";
import { useTheme } from "@/theme/ThemeProvider";
import { deriveEventState } from "@/utils/eventState";
import { EventCard } from "@/components/events/EventCard";
import { StoryRail } from "@/components/social/StoryRail";
import {
  AnimatedPressable,
  AppText,
  EmptyState,
  EventCardSkeleton,
  IconButton,
} from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const me = useMyProfile();
  const { palette } = useTheme();
  const requestLocation = useLocationStore((s) => s.request);
  const { unreadCount } = useNotifications();
  const { requests } = useMyRequests();

  const featured = useFeaturedEvents();
  const nearby = useDiscoveryEvents({ maxDistanceKm: 0, visibility: "all" });

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  const liveEvents = useMemo(
    () =>
      (nearby.data ?? []).filter((e) => deriveEventState(e) === "live"),
    [nearby.data],
  );
  const upcoming = useMemo(
    () =>
      (nearby.data ?? []).filter((e) => deriveEventState(e) !== "live"),
    [nearby.data],
  );
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const firstName = me?.displayName.split(" ")[0] ?? "you";
  const hour = new Date().getHours();
  const greeting =
    hour < 6 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Ready for tonight";

  return (
    <ScrollView
      className="flex-1 bg-app"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 120 }}
      refreshControl={
        <RefreshControl
          refreshing={featured.isRefetching || nearby.isRefetching}
          onRefresh={() => {
            featured.refetch();
            nearby.refetch();
          }}
          tintColor={palette.brand}
        />
      }
    >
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
            {pendingCount} request{pendingCount > 1 ? "s" : ""} awaiting host
            approval
          </AppText>
          <AppText variant="captionMedium" className="text-warning">
            View
          </AppText>
        </AnimatedPressable>
      )}

      {/* Live now */}
      {liveEvents.length > 0 && (
        <View className="mt-6">
          <View className="mb-3 flex-row items-center gap-2 px-5">
            <View className="h-2 w-2 rounded-full bg-live" />
            <AppText variant="heading">Live now</AppText>
          </View>
          <View className="gap-4 px-5">
            {liveEvents.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </View>
        </View>
      )}

      {/* Featured carousel */}
      <View className="mt-7">
        <View className="mb-3 flex-row items-center justify-between px-5">
          <AppText variant="heading">Featured</AppText>
          <AnimatedPressable onPress={() => router.push("/(tabs)/explore")}>
            <AppText variant="captionMedium" className="text-brand">
              See all
            </AppText>
          </AnimatedPressable>
        </View>
        {featured.isLoading ? (
          <View className="px-5">
            <EventCardSkeleton />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToAlignment="start"
            contentContainerClassName="gap-4 px-5"
          >
            {(featured.data ?? [])
              .filter((e) => deriveEventState(e) !== "live")
              .map((e) => (
                <EventCard key={e.id} event={e} hero />
              ))}
          </ScrollView>
        )}
      </View>

      {/* Upcoming nearby */}
      <View className="mt-7 px-5">
        <AppText variant="heading" className="mb-3">
          Happening soon
        </AppText>
        {nearby.isLoading ? (
          <View className="gap-4">
            <EventCardSkeleton />
            <EventCardSkeleton />
          </View>
        ) : upcoming.length === 0 ? (
          <EmptyState
            emoji="🌃"
            title="Quiet night… for now"
            message="No upcoming parties in range. Widen your distance filter or start your own."
            actionTitle="Host something"
            onAction={() => router.push("/event/new")}
          />
        ) : (
          <View className="gap-4">
            {upcoming.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
