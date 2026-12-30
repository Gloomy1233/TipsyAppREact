import React, { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { useLocationStore } from "@/store/locationStore";
import type { TipsyEvent } from "@/types/models";
import { EventCard } from "@/components/events/EventCard";
import { LocationNotice } from "@/components/places/LocationNotice";
import { PartyMap } from "@/components/events/PartyMap";
import {
  AppText,
  Button,
  Chip,
  DistanceSlider,
  EmptyState,
  EventCardSkeleton,
  IconButton,
  Input,
  LoadError,
  SegmentedControl,
  Sheet,
} from "@/components/ui";

export default function Explore() {
  const insets = useSafeAreaInsets();
  const coords = useLocationStore((s) => s.coords);
  const { filters, setFilters, resetFilters, view, setView, activeFilterCount } =
    useDiscoveryStore();
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const listRef = useRef<FlashListRef<TipsyEvent>>(null);

  const effectiveFilters = useMemo(
    () => ({ ...filters, query: search || undefined }),
    [filters, search],
  );
  const { events, error, isLoading, refetch, isRefetching } =
    useDiscoveryEvents(effectiveFilters);
  const filterCount = activeFilterCount();

  return (
    <View className="flex-1 bg-app" style={{ paddingTop: insets.top + 8 }}>
      {/* Header */}
      <View className="flex-row items-center gap-3 px-5 pb-3">
        <View className="flex-1">
          <AppText variant="title">Explore</AppText>
        </View>
        <SegmentedControl
          className="w-44"
          value={view}
          onChange={setView}
          options={[
            {
              value: "list",
              label: "List",
              icon: "list",
            },
            {
              value: "map",
              label: "Map",
              icon: "map",
            },
          ]}
        />
      </View>

      {/* Search + filter row */}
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
          label={filterCount > 0 ? `Filters, ${filterCount} on` : "Filters"}
          size={52}
          badge={filterCount}
          onPress={() => setShowFilters(true)}
        />
      </View>

      {/* Category quick chips */}
      <View className="pb-3">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 px-5"
        >
          {EVENT_CATEGORIES.map((c) => {
            const selected = filters.categories?.includes(c.id) ?? false;
            return (
              <Chip
                key={c.id}
                label={c.label}
                icon={c.icon}
                size="sm"
                selected={selected}
                onPress={() =>
                  setFilters({
                    categories: selected
                      ? (filters.categories ?? []).filter((x) => x !== c.id)
                      : [...(filters.categories ?? []), c.id],
                  })
                }
              />
            );
          })}
        </ScrollView>
      </View>

      <LocationNotice className="px-5 pb-3" />

      {view === "list" ? (
        <FlashList
          ref={listRef}
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View className="px-5 pb-4">
              <EventCard event={item} />
            </View>
          )}
          onRefresh={refetch}
          refreshing={isRefetching}
          contentContainerStyle={{ paddingBottom: 130, paddingTop: 4 }}
          ListEmptyComponent={
            isLoading ? (
              <View className="gap-4 px-5">
                <EventCardSkeleton />
                <EventCardSkeleton />
              </View>
            ) : error && events.length === 0 ? (
              <LoadError error={error} onRetry={refetch} />
            ) : (
              <EmptyState
                icon="explore"
                title="Nothing matches"
                message="Try widening the distance or clearing some filters."
                actionTitle="Reset filters"
                onAction={() => {
                  setSearch("");
                  resetFilters();
                }}
              />
            )
          }
        />
      ) : (
        <PartyMap events={events} center={coords} bottom={96} />
      )}

      {/* Filters sheet */}
      <Sheet visible={showFilters} onClose={() => setShowFilters(false)}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          className="max-h-[560px]"
        >
          <AppText variant="heading" className="mb-5">
            Filters
          </AppText>

          <DistanceSlider
            valueKm={filters.maxDistanceKm ?? 0}
            onChange={(km) => setFilters({ maxDistanceKm: km })}
            className="mb-6"
          />

          <AppText variant="label" className="mb-3">
            Music
          </AppText>
          <View className="mb-6 flex-row flex-wrap gap-2">
            {MUSIC_GENRES.map((m) => {
              const selected = filters.music?.includes(m.id) ?? false;
              return (
                <Chip
                  key={m.id}
                  label={m.label}
                  icon={m.icon}
                  size="sm"
                  selected={selected}
                  onPress={() =>
                    setFilters({
                      music: selected
                        ? (filters.music ?? []).filter((x) => x !== m.id)
                        : [...(filters.music ?? []), m.id],
                    })
                  }
                />
              );
            })}
          </View>

          <AppText variant="label" className="mb-3">
            Access
          </AppText>
          <SegmentedControl
            className="mb-6"
            value={filters.visibility ?? "all"}
            onChange={(v) =>
              setFilters({ visibility: v as "all" | "public" | "private" })
            }
            options={[
              { value: "all", label: "All" },
              { value: "public", label: "Public" },
              { value: "private", label: "Private" },
            ]}
          />

          <View className="mb-2 flex-row flex-wrap gap-2">
            <Chip
              label="Free entry only"
              icon="ticket"
              selected={!!filters.freeOnly}
              onPress={() => setFilters({ freeOnly: !filters.freeOnly })}
            />
          </View>

          <View className="mt-4 flex-row gap-3">
            <Button
              title="Reset"
              variant="secondary"
              className="flex-1"
              onPress={resetFilters}
            />
            <Button
              title={`Show ${events.length} part${events.length === 1 ? "y" : "ies"}`}
              className="flex-[2]"
              onPress={() => setShowFilters(false)}
            />
          </View>
        </ScrollView>
      </Sheet>
    </View>
  );
}
