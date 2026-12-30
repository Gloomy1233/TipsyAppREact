import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Button, LookPicker, SegmentedControl } from "@/components/ui";
import { useTheme, type ThemePreference } from "@/theme/ThemeProvider";

/**
 * The first screen on a phone that never ran the app: how should it look? The
 * whole screen changes while you choose, so there is nothing to imagine.
 */
export default function ChooseLook() {
  const insets = useSafeAreaInsets();
  const { look, preference, setPreference, confirmLook } = useTheme();
  return (
    <ScrollView
      className="flex-1 bg-app"
      bounces={false}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20 }}
    >
      <View className="flex-1 justify-between gap-8 px-5">
        <View className="gap-1.5">
          <AppText variant="hero">Pick your light</AppText>
          <AppText className="text-ink-dim">Same parties, two ways to see them. Tap one and the app changes with you.</AppText>
        </View>
        <LookPicker tall />
        <View className="gap-2.5">
          <AppText variant="label">Day or night</AppText>
          <SegmentedControl<ThemePreference>
            value={preference}
            onChange={setPreference}
            options={[
              { value: "light", label: "Day", icon: "sun" },
              { value: "dark", label: "Night", icon: "moon" },
              { value: "system", label: "Auto", icon: "phone" },
            ]}
          />
          <AppText variant="caption">Auto follows your phone. You can change both later, in Settings.</AppText>
        </View>
        <Button
          title={look === "neon" ? "Go with Neon" : "Go with Pastel"}
          size="lg"
          fullWidth
          iconRight="forward"
          onPress={confirmLook}
        />
      </View>
    </ScrollView>
  );
}
