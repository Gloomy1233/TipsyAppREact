import React from "react";
import { ScrollView, View } from "react-native";
import { MUSIC_GENRES } from "@/constants/events";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { AppText, Button, Chip, DistanceSlider, SegmentedControl, Sheet } from "@/components/ui";
import { copy } from "@/copy";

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
    <Sheet visible={visible} onClose={onClose} label={copy.filtersSheet.filters}>
      <AppText variant="heading" className="pb-4">
        {copy.filtersSheet.filters}
      </AppText>
      <ScrollView showsVerticalScrollIndicator={false} className="shrink" contentContainerClassName="gap-6 pb-5">
        <DistanceSlider
          valueKm={filters.maxDistanceKm ?? 0}
          onChange={(km) => setFilters({ maxDistanceKm: km })}
        />
        <View className="gap-3">
          <AppText variant="label">{copy.filtersSheet.entry}</AppText>
          <View className="flex-row">
            <Chip
              label={copy.filtersSheet.freeOnly}
              icon="ticket"
              selected={!!filters.freeOnly}
              onPress={() => setFilters({ freeOnly: !filters.freeOnly })}
            />
          </View>
          <SegmentedControl
            value={filters.visibility ?? "all"}
            onChange={(visibility) => setFilters({ visibility })}
            options={[
              { value: "all", label: copy.filtersSheet.all },
              { value: "public", label: copy.common.public },
              { value: "private", label: copy.common.private },
            ]}
          />
        </View>
        <View className="gap-3">
          <AppText variant="label">{copy.filtersSheet.music}</AppText>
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
        <Button title={copy.filtersSheet.reset} variant="secondary" className="flex-1" onPress={resetFilters} />
        <Button
          title={found > 0 ? copy.filtersSheet.show(found) : copy.filtersSheet.nothingMatches}
          className="flex-[2]"
          onPress={onClose}
        />
      </View>
    </Sheet>
  );
}
