import React from "react";
import { ScrollView, View } from "react-native";
import { MUSIC_GENRES } from "@/constants/events";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { AppText, Button, Chip, DistanceSlider, SegmentedControl, Sheet } from "@/components/ui";
import { pluralize } from "@/utils/format";

/** The filters that don't stand above the list. They work right away, so the button only closes. */
export function FiltersSheet({
  visible,
  onClose,
  found,
}: {
  visible: boolean;
  onClose: () => void;
  found: number;
}) {
  const { filters, setFilters, resetFilters } = useDiscoveryStore();
  const music = filters.music ?? [];
  return (
    <Sheet visible={visible} onClose={onClose} label="Filters">
      <AppText variant="heading" className="pb-4">
        Filters
      </AppText>
      <ScrollView showsVerticalScrollIndicator={false} className="shrink" contentContainerClassName="gap-6 pb-5">
        <DistanceSlider
          valueKm={filters.maxDistanceKm ?? 0}
          onChange={(km) => setFilters({ maxDistanceKm: km })}
        />
        <View className="gap-3">
          <AppText variant="label">Entry</AppText>
          <View className="flex-row">
            <Chip
              label="Free only"
              icon="ticket"
              selected={!!filters.freeOnly}
              onPress={() => setFilters({ freeOnly: !filters.freeOnly })}
            />
          </View>
          <SegmentedControl
            value={filters.visibility ?? "all"}
            onChange={(visibility) => setFilters({ visibility })}
            options={[
              { value: "all", label: "All" },
              { value: "public", label: "Public" },
              { value: "private", label: "Private" },
            ]}
          />
        </View>
        <View className="gap-3">
          <AppText variant="label">Music</AppText>
          <View className="flex-row flex-wrap gap-2">
            {MUSIC_GENRES.map((m) => (
              <Chip
                key={m.id}
                size="sm"
                label={m.label}
                icon={m.icon}
                selected={music.includes(m.id)}
                onPress={() =>
                  setFilters({ music: music.includes(m.id) ? music.filter((x) => x !== m.id) : [...music, m.id] })
                }
              />
            ))}
          </View>
        </View>
      </ScrollView>
      <View className="flex-row gap-3">
        <Button title="Reset" variant="secondary" className="flex-1" onPress={resetFilters} />
        <Button
          title={found > 0 ? `Show ${pluralize(found, "party", "parties")}` : "Nothing matches"}
          className="flex-[2]"
          onPress={onClose}
        />
      </View>
    </Sheet>
  );
}
