import React from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WifiOff } from "lucide-react-native";
import { AppText } from "@/components/ui";
import { useOnline } from "@/hooks/useOnline";
import { useTheme } from "@/theme/ThemeProvider";

/** Above everything, for as long as there is no signal. */
export function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  if (online) return null;
  return (
    <Animated.View
      entering={FadeInDown}
      exiting={FadeOutDown}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      className="absolute inset-x-0 items-center"
      style={{ top: insets.top + 2 }}
    >
      <View className="flex-row items-center gap-2 rounded-full border border-line bg-elevated px-3.5 py-1.5">
        <WifiOff size={13} color={palette.warning} />
        <AppText variant="captionMedium" className="text-ink">
          No signal. You&apos;re seeing what was loaded before.
        </AppText>
      </View>
    </Animated.View>
  );
}
