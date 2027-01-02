import React, { useEffect, useMemo } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { ClockBar } from "@/components/ui/ClockBar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EventCard } from "@/components/events/EventCard";
import { HomeHero, useHeroPaint } from "@/components/events/HomeHero";
import { MyNights } from "@/components/events/MyNights";
import { FirstSteps } from "@/components/home/FirstSteps";
import { NowCard } from "@/components/home/NowCard";
import { LocationNotice } from "@/components/places/LocationNotice";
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
import { useCards } from "@/hooks/useFrame";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { useFolds, type MoreRow } from "@/hooks/useFolds";
import { usePull } from "@/hooks/usePull";
import { useMyNights } from "@/hooks/useMyNights";
import { useNow } from "@/hooks/useNow";
import { useNotifications } from "@/hooks/useSocial";
import { isDemoBackend } from "@/services/api";
import { useAuthStore, useMyProfile } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import type { TipsyEvent } from "@/types/models";
import { byNight } from "@/utils/when";
import { copy } from "@/copy";

/** "Nearby" for someone who hasn't chosen a distance. */
const NEARBY_KM = 100;

type Row =
  | { type: "heading"; key: string; title: string; live: boolean }
  | { type: "event"; key: string; event: TipsyEvent }
  | MoreRow;
/** How many parties of one night are shown at first. */
const FIRST = 4;

/** Side by side, a night with one party leaves a hole. So it shares its row with the next one. Two at most, or the heading says nothing. */
function fillRows(nights: ReturnType<typeof byNight>, columns: number): ReturnType<typeof byNight> {
  if (columns === 1) return nights;
  const out: ReturnType<typeof byNight> = [];
  for (const night of nights) {
    const last = out[out.length - 1];
    if (last && !last.title.includes(",") && last.events.length % columns !== 0) {
      const title = `${last.title}, ${night.title[0]!.toLowerCase()}${night.title.slice(1)}`;
      out[out.length - 1] = { ...last, title, events: [...last.events, ...night.events] };
    } else out.push(night);
  }
  return out;
}

/** The way out of the demo city, once you've seen it. */
function DemoEnd() {
  const leave = useAction(useAuthStore.getState().signOut);
  return (
    <View className="mx-5 mt-2 gap-3 rounded-lg bg-brand-soft p-5">
      <AppText variant="heading">{copy.home.thatsTheDemoCity}</AppText>
      <AppText variant="caption" className="text-ink">
        {copy.home.thePeopleAndParties}
      </AppText>
      <Button title={copy.home.leaveTheDemo} variant="secondary" loading={leave.busy} onPress={() => leave.run()} />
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
  const hour = new Date(now).getHours();
  const wall = useHeroPaint(hour);
  const cards = useCards();
  const grid = cards.columns > 1;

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

  const { open, fold, draw } = useFolds(cards.columns * FIRST);
  const rows = useMemo<Row[]>(() => {
    // Mine have their door above.
    const known = new Set(mine.nights.map((n) => n.event.id));
    const nights = fillRows(byNight(shown.events.filter((e) => !known.has(e.id)), now), cards.columns);
    return nights.flatMap(({ key, title, events }): Row[] => {
      const part = fold(key, events);
      return [
        { type: "heading", key, title, live: key === "live" },
        ...part.shown.map((event) => ({ type: "event" as const, key: event.id, event })),
        ...part.more,
      ];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fold` only depends on `open`.
  }, [shown.events, mine.nights, now, cards.columns, open]);

  // In a grid the list has an edge of its own, and the top reaches over it.
  const header = (
    <View className="gap-6 pb-5" style={grid && { marginHorizontal: -10 }}>
      <HomeHero
        hour={hour}
        name={me?.displayName.split(" ")[0]}
        onSwipe={shown.events.length > 0 ? () => router.push("/clips") : undefined}
      >
        <IconButton icon="search" label={copy.home.searchPeopleAndParties} look="glass" onPress={() => router.push("/search")} />
        <IconButton icon="bell" label={copy.home.notifications} count={unreadCount} look="glass" onPress={() => router.push("/notifications")} />
      </HomeHero>
      <NowCard nights={mine.nights} />
      {mine.nights.length === 0 && !mine.loading && !mine.error ? <FirstSteps /> : null}
      <MyNights {...mine} />
      <StoryRail />
      <LocationNotice className="px-5" />
      {quiet && rows.length > 0 ? (
        <AppText variant="caption" className="px-5">
          {copy.home.nothingCloseByYet}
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
            <SectionHeading title={item.title} icon={item.live ? "live" : undefined} className={grid ? "px-2.5 pb-3 pt-4" : "px-5 pb-3 pt-2"} />
          ) : item.type === "more" ? (
            draw(item, grid ? "px-2.5 pb-4" : "px-5 pb-4")
          ) : (
            <View className={grid ? "px-2.5 pb-5" : "px-5 pb-4"}>
              <EventCard event={item.event} width={grid ? cards.width : undefined} />
            </View>
          )
        }
        numColumns={cards.columns}
        overrideItemLayout={(layout, row) => {
          if (row.type !== "event") layout.span = cards.columns;
        }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: grid ? 10 : 0 }}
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
                title={copy.home.quietNightForNow}
                message={copy.home.noPartiesComingUp}
                actionTitle={copy.home.hostSomething}
                onAction={() => router.push("/event/new")}
              />
            )}
            {isDemoBackend() && shown.isSuccess ? <DemoEnd /> : null}
          </>
        }
      />
      {/* The clock stands on the same wall when the page has gone up under it. */}
      <View pointerEvents="none" className="absolute inset-x-0 top-0" style={{ height: insets.top, backgroundColor: wall.wall }} />
      <ClockBar style={wall.on === "#FFFFFF" ? "light" : "dark"} animated />
    </View>
  );
}
