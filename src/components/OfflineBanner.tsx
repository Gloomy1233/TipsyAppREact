import React from "react";
import { View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icons/Icon";
import { AppText } from "@/components/ui";
import { useOnline } from "@/hooks/useOnline";
import { duration, ease } from "@/theme/motion";
import { copy } from "@/copy";

/** Above everything, for as long as there is no signal. */
export function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <Animated.View
      entering={FadeInUp.duration(duration.room).easing(ease.out)}
      exiting={FadeOutUp.duration(duration.quick)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      className="absolute inset-x-4 items-center"
      style={{ top: insets.top + 2 }}
    >
      <View className="flex-row items-center gap-2 rounded-sm border border-line-strong bg-elevated px-3 py-1.5">
        <Icon name="noSignal" size={18} paint="honey" />
        <AppText variant="captionMedium" className="shrink text-ink">
          {copy.offlineBanner.noSignalYoureSeeing}
        </AppText>
      </View>
    </Animated.View>
  );
}
