import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { EVENT_CATEGORIES } from "@/constants/events";
import { TWO_COLUMNS, useCards, useFrame } from "@/hooks/useFrame";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { usePull } from "@/hooks/usePull";
import { messageOf } from "@/services/errors";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { useLocationStore } from "@/store/locationStore";
import { WHEN_LABEL, type When } from "@/utils/when";
import { EventCard } from "@/components/events/EventCard";
import { PartyStreet } from "@/components/events/PartyStreet";
import { FiltersSheet } from "@/components/events/FiltersSheet";
import { PartyMap } from "@/components/events/PartyMap";
import { PlaceChip } from "@/components/places/LocationNotice";
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  EventCardSkeleton,
  IconButton,
  Input,
  LoadError,
  Loader,
} from "@/components/ui";
import { useShadow } from "@/theme/ThemeProvider";
import type { TipsyEvent } from "@/types/models";
import { copy } from "@/copy";

/** What the tab bar covers, without the circle that stands out of it. */
const TABS = 96;

/** Every party there is, narrowed down: by night, by kind, on the street or in a list. */
export default function Explore() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const shadow = useShadow();
  const { coords, precise } = useLocationStore();
  const { filters, setFilters, resetFilters, view, setView, activeFilterCount } = useDiscoveryStore();
  const [filtering, setFiltering] = useState(false);
  const [search, setSearch] = useState("");
  const [returns, setReturns] = useState(0);
  const { width } = useFrame();
  // Room for both: the list stays, and the map stands beside it.
  const both = width >= TWO_COLUMNS;

  const all = useMemo(() => ({ ...filters, query: search || undefined }), [filters, search]);
  const { events, error, isLoading, refetch } = useDiscoveryEvents(all);
  const pull = usePull(refetch);
  const count = activeFilterCount();
  const narrowed = count > 0 || !!search || !!filters.when || !!filters.categories?.length;
  const failed = !!error && events.length === 0;

  const clear = () => {
    setSearch("");
    resetFilters();
  };
  const toggleCategory = (id: (typeof EVENT_CATEGORIES)[number]["id"]) => {
    const now = filters.categories ?? [];
    setFilters({ categories: now.includes(id) ? now.filter((c) => c !== id) : [...now, id] });
  };

  const none = narrowed
    ? {
        title: copy.explore.nothingMatches,
        message: copy.explore.noDoorLikeThat,
        actionTitle: copy.explore.clearEverything,
        onAction: clear,
      }
    : {
        title: copy.explore.noPartiesHereYet,
        message: copy.explore.lookFurtherOutOr,
        actionTitle: copy.explore.searchEverywhere,
        onAction: () => setFilters({ maxDistanceKm: 0 }),
      };

  const toggle = (
    <Button
      title={view === "map" ? copy.explore.list : copy.explore.map}
      accessibilityLabel={view === "map" ? copy.explore.showAsAList : copy.explore.showOnTheMap}
      icon={view === "map" ? "list" : "map"}
      variant="secondary"
      className="bg-elevated"
      style={shadow}
      onPress={() => setView(view === "map" ? "list" : "map")}
    />
  );

  const list = (bottom: number) => (
    <Parties
      events={events}
      pull={pull}
      bottom={bottom}
      top={
        events.length > 0 && narrowed ? (
          <View className="flex-row items-center justify-between px-5 pb-2.5">
            <AppText variant="captionMedium" accessibilityLiveRegion="polite">
              {copy.explore.countParties(events.length)}
            </AppText>
            <Button title={copy.explore.clear} size="sm" variant="ghost" onPress={clear} />
          </View>
        ) : null
      }
      empty={
        isLoading ? (
          <View className="gap-4 px-5">
            <EventCardSkeleton />
            <EventCardSkeleton />
          </View>
        ) : failed ? (
          <LoadError error={error} onRetry={refetch} />
        ) : (
          <EmptyState icon="explore" {...none} />
        )
      }
    />
  );

  return (
    <View className="flex-1 bg-app" style={{ paddingTop: insets.top + (both ? 20 : 8) }}>
      <View className="flex-row items-center gap-2.5 px-5 pb-3">
        <View className="flex-1">
          <Input
            icon="search"
            accessibilityLabel={copy.explore.searchPartiesAreasAnd}
            placeholder={copy.explore.partiesAreasTags}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            rightSlot={
              search ? (
                <IconButton
                  icon="close"
                  label={copy.explore.clearTheSearch}
                  look="plain"
                  className="-mr-3"
                  onPress={() => setSearch("")}
                />
              ) : undefined
            }
          />
        </View>
        <IconButton icon="play" label={copy.home.swipePartiesLabel} size={52} onPress={() => router.push("/clips")} />
        <IconButton
          icon="filters"
          label={count > 0 ? copy.explore.filtersOn(count) : copy.explore.filters}
          size={52}
          badge={count}
          onPress={() => setFiltering(true)}
        />
      </View>

      <View className="pb-3">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5">
          <PlaceChip />
          {(Object.keys(WHEN_LABEL) as When[]).map((when) => (
            <Chip
              key={when}
              size="sm"
              label={WHEN_LABEL[when]}
              selected={filters.when === when}
              onPress={() => setFilters({ when: filters.when === when ? undefined : when })}
            />
          ))}
          <View className="my-1.5 w-px bg-line-strong" />
          {EVENT_CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              size="sm"
              label={c.label}
              icon={c.icon}
              selected={!!filters.categories?.includes(c.id)}
              onPress={() => toggleCategory(c.id)}
            />
          ))}
        </ScrollView>
      </View>

      {both ? (
        <PartyStreet events={events} center={coords} me={precise ? coords : null} width={width}>
          {list(40)}
        </PartyStreet>
      ) : view === "map" ? (
        <PartyMap
          events={events}
          center={coords}
          me={precise ? coords : null}
          returns={returns}
          bottom={TABS}
          controls={
            <View pointerEvents="box-none" className="flex-row items-center justify-between px-5">
              <IconButton
                icon="place"
                label={precise ? copy.explore.backToWhereI : copy.explore.backToTheCenter}
                className="border-line-strong bg-elevated"
                style={shadow}
                onPress={() => setReturns((n) => n + 1)}
              />
              {toggle}
            </View>
          }
          note={
            isLoading ? (
              <View className="flex-row items-center gap-3">
                <Loader size={22} label={copy.explore.lookingForParties} />
                <AppText>{copy.explore.lookingForParties}</AppText>
              </View>
            ) : failed ? (
              <Note
                title={copy.explore.partiesDidntLoad}
                message={messageOf(error)}
                actionTitle={copy.common.tryAgain}
                onAction={refetch}
              />
            ) : (
              <Note {...none} />
            )
          }
        />
      ) : (
        <>
          {list(TABS + 96)}
          <View pointerEvents="box-none" className="absolute inset-x-0 items-center" style={{ bottom: TABS + 28 }}>
            {toggle}
          </View>
        </>
      )}

      <FiltersSheet visible={filtering} onClose={() => setFiltering(false)} found={events.length} />
    </View>
  );
}

/** The parties as cards, side by side where they fit. */
function Parties({
  events,
  pull,
  bottom,
  top,
  empty,
}: {
  events: TipsyEvent[];
  pull: ReturnType<typeof usePull>;
  bottom: number;
  top: React.ReactElement | null;
  empty: React.ReactElement;
}) {
  const cards = useCards();
  const grid = cards.columns > 1;
  return (
    <FlashList
      data={events}
      numColumns={cards.columns}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View className={grid ? "px-2.5 pb-5" : "px-5 pb-4"}>
          <EventCard event={item} width={grid ? cards.width : undefined} />
        </View>
      )}
      {...pull}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottom, paddingTop: 4, paddingHorizontal: grid ? 10 : 0 }}
      ListHeaderComponent={top}
      ListEmptyComponent={empty}
    />
  );
}

/** An empty map says so where the cards would be. */
function Note(props: { title: string; message: string; actionTitle: string; onAction: () => void }) {
  return (
    <View className="items-start gap-1" accessibilityLiveRegion="polite">
      <AppText variant="subheading">{props.title}</AppText>
      <AppText variant="caption">{props.message}</AppText>
      <Button title={props.actionTitle} size="sm" variant="ghost" className="mt-2" onPress={props.onAction} />
    </View>
  );
}
