import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Button, LookPicker, SegmentedControl } from "@/components/ui";
import { useWayIn } from "@/hooks/useFrame";
import { useTheme, type ThemePreference } from "@/theme/ThemeProvider";
import { copy } from "@/copy";
import { cn } from "@/utils/cn";

/**
 * The first screen on a phone that never ran the app: how should it look? The
 * whole screen changes while you choose, so there is nothing to imagine.
 */
export default function ChooseLook() {
  const insets = useSafeAreaInsets();
  // On a phone the button is where the thumb is. In a large window everything stays together in the middle.
  const phone = useWayIn() === "phone";
  const { look, preference, setPreference, confirmLook } = useTheme();
  return (
    <ScrollView
      className="flex-1 bg-app"
      bounces={false}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20 }}
    >
      <View className={cn("flex-1 gap-8 px-5", phone ? "justify-between" : "justify-center")}>
        <View className="gap-1.5">
          <AppText variant="hero">{copy.look.pickYourLight}</AppText>
          <AppText className="text-ink-dim">{copy.look.samePartiesTwoWays}</AppText>
        </View>
        <LookPicker tall />
        <View className="gap-2.5">
          <AppText variant="label">{copy.look.dayOrNight}</AppText>
          <SegmentedControl<ThemePreference>
            value={preference}
            onChange={setPreference}
            options={[
              { value: "light", label: copy.common.day, icon: "sun" },
              { value: "dark", label: copy.common.night, icon: "moon" },
              { value: "system", label: copy.look.auto, icon: "phone" },
            ]}
          />
          <AppText variant="caption">{copy.look.autoFollowsYourPhone}</AppText>
        </View>
        <Button
          title={{ pastel: copy.look.goWithPastel, neon: copy.look.goWithNeon, material: copy.look.goWithMaterial }[look]}
          size="lg"
          fullWidth
          iconRight="forward"
          onPress={confirmLook}
        />
      </View>
    </ScrollView>
  );
}
