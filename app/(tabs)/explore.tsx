import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { EVENT_CATEGORIES } from "@/constants/events";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { usePull } from "@/hooks/usePull";
import { messageOf } from "@/services/errors";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { useLocationStore } from "@/store/locationStore";
import { WHEN_LABEL, type When } from "@/utils/when";
import { pluralize } from "@/utils/format";
import { EventCard } from "@/components/events/EventCard";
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

/** What the tab bar covers. */
const TABS = 96;

/** Every party there is, narrowed down: by night, by kind, on the street or in a list. */
export default function Explore() {
  const insets = useSafeAreaInsets();
  const shadow = useShadow();
  const { coords, precise } = useLocationStore();
  const { filters, setFilters, resetFilters, view, setView, activeFilterCount } = useDiscoveryStore();
  const [filtering, setFiltering] = useState(false);
  const [search, setSearch] = useState("");
  const [returns, setReturns] = useState(0);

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
        title: "Nothing matches",
        message: "No door like that right now. Widen the distance or drop a filter.",
        actionTitle: "Clear everything",
        onAction: clear,
      }
    : {
        title: "No parties here yet",
        message: "Look further out, or be the first to open a door.",
        actionTitle: "Search everywhere",
        onAction: () => setFilters({ maxDistanceKm: 0 }),
      };

  const toggle = (
    <Button
      title={view === "map" ? "List" : "Map"}
      accessibilityLabel={view === "map" ? "Show as a list" : "Show on the map"}
      icon={view === "map" ? "list" : "map"}
      variant="secondary"
      className="bg-elevated"
      style={shadow}
      onPress={() => setView(view === "map" ? "list" : "map")}
    />
  );

  return (
    <View className="flex-1 bg-app" style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-row items-center gap-2.5 px-5 pb-3">
        <View className="flex-1">
          <Input
            icon="search"
            accessibilityLabel="Search parties, areas and tags"
            placeholder="Parties, areas, tags"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            rightSlot={
              search ? (
                <IconButton
                  icon="close"
                  label="Clear the search"
                  look="plain"
                  className="-mr-3"
                  onPress={() => setSearch("")}
                />
              ) : undefined
            }
          />
        </View>
        <IconButton
          icon="filters"
          label={count > 0 ? `Filters, ${count} on` : "Filters"}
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

      {view === "map" ? (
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
                label={precise ? "Back to where I am" : "Back to the center"}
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
                <Loader size={22} label="Looking for parties" />
                <AppText>Looking for parties</AppText>
              </View>
            ) : failed ? (
              <Note
                title="Parties didn't load"
                message={messageOf(error)}
                actionTitle="Try again"
                onAction={refetch}
              />
            ) : (
              <Note {...none} />
            )
          }
        />
      ) : (
        <>
          <FlashList
            data={events}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View className="px-5 pb-4">
                <EventCard event={item} />
              </View>
            )}
            {...pull}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: TABS + 80, paddingTop: 4 }}
            ListHeaderComponent={
              events.length > 0 && narrowed ? (
                <View className="flex-row items-center justify-between px-5 pb-2.5">
                  <AppText variant="captionMedium" accessibilityLiveRegion="polite">
                    {pluralize(events.length, "party", "parties")}
                  </AppText>
                  <Button title="Clear" size="sm" variant="ghost" onPress={clear} />
                </View>
              ) : null
            }
            ListEmptyComponent={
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
          <View className="absolute right-5" style={{ bottom: TABS + 12 }}>
            {toggle}
          </View>
        </>
      )}

      <FiltersSheet visible={filtering} onClose={() => setFiltering(false)} found={events.length} />
    </View>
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
