import React, { useMemo, useRef, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import MapView, { Circle, Marker, PROVIDER_DEFAULT } from "react-native-maps";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import {
  LayoutList,
  Map as MapIcon,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { useLocationStore } from "@/store/locationStore";
import { useTheme } from "@/theme/ThemeProvider";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { deriveEventState } from "@/utils/eventState";
import { EventCard } from "@/components/events/EventCard";
import {
  AnimatedPressable,
  AppText,
  Badge,
  Button,
  Chip,
  DistanceSlider,
  EmptyState,
  EventCardSkeleton,
  IconButton,
  Input,
  ListRow,
  SegmentedControl,
  Sheet,
} from "@/components/ui";

const darkMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#171727" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8a8aa3" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0e0e1a" }] },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#232338" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0c0c19" }],
  },
  {
    featureType: "poi",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "transit",
    stylers: [{ visibility: "off" }],
  },
];

function MapCallout({ event }: { event: TipsyEvent }) {
  const cat = categoryMeta(event.category);
  const live = deriveEventState(event) === "live";
  return (
    <View className="items-center">
      {live && <Badge label="Live" tone="live" dot className="mb-1" />}
      <View className="h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-surface shadow-lg">
        <AppText style={{ fontSize: 18 }}>{cat.emoji}</AppText>
      </View>
    </View>
  );
}

export default function Explore() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const coords = useLocationStore((s) => s.coords);
  const { filters, setFilters, resetFilters, view, setView, activeFilterCount } =
    useDiscoveryStore();
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const mapRef = useRef<MapView>(null);
  const listRef = useRef<FlashListRef<TipsyEvent>>(null);

  const effectiveFilters = useMemo(
    () => ({ ...filters, query: search || undefined }),
    [filters, search],
  );
  const { data, isLoading, refetch, isRefetching } =
    useDiscoveryEvents(effectiveFilters);
  const events = data ?? [];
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
              icon: (
                <LayoutList
                  size={14}
                  color={view === "list" ? palette.ink : palette.inkFaint}
                />
              ),
            },
            {
              value: "map",
              label: "Map",
              icon: (
                <MapIcon
                  size={14}
                  color={view === "map" ? palette.ink : palette.inkFaint}
                />
              ),
            },
          ]}
        />
      </View>

      {/* Search + filter row */}
      <View className="flex-row items-center gap-2.5 px-5 pb-3">
        <View className="flex-1">
          <Input
            placeholder="Search parties, areas, tags…"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            rightSlot={
              search ? (
                <AnimatedPressable onPress={() => setSearch("")} hitSlop={8}>
                  <X size={16} color={palette.inkFaint} />
                </AnimatedPressable>
              ) : undefined
            }
          />
        </View>
        <View className="relative">
          <IconButton onPress={() => setShowFilters(true)} className="h-[52px] w-[52px] rounded-md">
            <SlidersHorizontal size={20} color={palette.ink} />
          </IconButton>
          {filterCount > 0 && (
            <View className="absolute -right-1.5 -top-1.5 h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 border-2 border-app">
              <AppText variant="micro" className="text-white font-sans-semibold">
                {filterCount}
              </AppText>
            </View>
          )}
        </View>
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
                emoji={c.emoji}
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
            ) : (
              <EmptyState
                emoji="🔭"
                title="Nothing matches"
                message="Try widening the distance or clearing some filters."
                actionTitle="Reset filters"
                onAction={resetFilters}
              />
            )
          }
        />
      ) : (
        <View className="flex-1 overflow-hidden rounded-t-2xl">
          <MapView
            ref={mapRef}
            provider={PROVIDER_DEFAULT}
            style={{ flex: 1 }}
            customMapStyle={isDark ? darkMapStyle : []}
            initialRegion={{
              latitude: coords.latitude,
              longitude: coords.longitude,
              latitudeDelta: 0.12,
              longitudeDelta: 0.12,
            }}
            showsUserLocation
            showsMyLocationButton={false}
            toolbarEnabled={false}
          >
            {events.map((e) => (
              <React.Fragment key={e.id}>
                {/* Privacy circle — events never expose exact pins before approval */}
                <Circle
                  center={e.location.approx}
                  radius={e.location.approx.radiusM}
                  strokeColor={`${palette.brand}55`}
                  fillColor={`${palette.brand}22`}
                />
                <Marker
                  coordinate={e.location.approx}
                  onPress={() => router.push(`/event/${e.id}`)}
                  tracksViewChanges={false}
                >
                  <MapCallout event={e} />
                </Marker>
              </React.Fragment>
            ))}
          </MapView>

          {/* Bottom map cards */}
          <View className="absolute bottom-28 left-0 right-0">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={width * 0.78 + 12}
              decelerationRate="fast"
              contentContainerClassName="gap-3 px-5"
            >
              {events.slice(0, 10).map((e) => (
                <AnimatedPressable
                  key={e.id}
                  className="w-[78vw] max-w-[340px] rounded-lg border border-line bg-elevated p-3"
                  style={{ width: width * 0.78 }}
                  onPress={() => router.push(`/event/${e.id}`)}
                  pressScale={0.97}
                >
                  <AppText variant="bodySemibold" numberOfLines={1}>
                    {e.title}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1}>
                    {e.location.approx.areaLabel} ·{" "}
                    {categoryMeta(e.category).label} · {e.counts.approved}/
                    {e.capacity} going
                  </AppText>
                </AnimatedPressable>
              ))}
            </ScrollView>
          </View>
        </View>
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
                  emoji={m.emoji}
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
              emoji="🎟️"
              selected={!!filters.freeOnly}
              onPress={() => setFilters({ freeOnly: !filters.freeOnly })}
            />
            <Chip
              label="Friends attending"
              emoji="👯"
              selected={!!filters.friendsAttending}
              onPress={() =>
                setFilters({ friendsAttending: !filters.friendsAttending })
              }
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
