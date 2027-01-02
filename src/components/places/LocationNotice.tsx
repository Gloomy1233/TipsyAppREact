import React, { useState } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Button, Chip } from "@/components/ui";
import { useLocationStore, usePlaceName } from "@/store/locationStore";
import { PlaceSheet } from "./PlaceSheet";
import { copy } from "@/copy";

/** Where the lists are looking. Tap to look somewhere else. */
export function PlaceButton({ color }: { color?: string }) {
  const name = usePlaceName();
  const [open, setOpen] = useState(false);
  return (
    <>
      <AnimatedPressable
        accessibilityLabel={copy.locationNotice.partiesChangeThePlace(name)}
        haptic="light"
        hitSlop={12}
        onPress={() => setOpen(true)}
        className="min-h-[28px] flex-row items-center gap-1.5 self-start"
      >
        <Icon name="place" size={18} color={color} />
        <AppText variant="captionMedium" className="shrink text-ink" style={color ? { color } : undefined} numberOfLines={1}>
          {name}
        </AppText>
        <Icon name="forward" size={14} color={color} style={{ transform: [{ rotate: "90deg" }] }} />
      </AnimatedPressable>
      <PlaceSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The same as `PlaceButton`, in a row of filters. */
export function PlaceChip() {
  const name = usePlaceName();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Chip
        size="sm"
        icon="place"
        label={name}
        accessibilityLabel={copy.locationNotice.partiesChangeThePlace(name)}
        onPress={() => setOpen(true)}
      />
      <PlaceSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Says that the list isn't around you, until you have said where you want to look. */
export function LocationNotice({ className }: { className?: string }) {
  const answered = useLocationStore((s) => s.precise || !!s.place || s.permission === "denied");
  const [open, setOpen] = useState(false);
  return (
    <>
      {answered ? null : (
        <View className={className}>
          <View className="max-w-[640px] flex-row items-center gap-3 rounded-lg bg-brand-soft py-2.5 pl-4 pr-2.5">
            <Icon name="place" size={24} />
            <AppText variant="caption" className="flex-1 text-ink">
              {copy.locationNotice.showingAthensTellUs}
            </AppText>
            <Button title={copy.locationNotice.setPlace} size="sm" variant="secondary" onPress={() => setOpen(true)} />
          </View>
        </View>
      )}
      <PlaceSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
