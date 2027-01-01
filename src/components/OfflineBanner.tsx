import React from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icons/Icon";
import { AppText } from "@/components/ui";
import { useOnline } from "@/hooks/useOnline";
import { copy } from "@/copy";

/**
 * A line above every page for as long as there is no signal. The pages move down
 * for it: over them it would hide the way back.
 */
export function OfflineBanner({ children }: { children: React.ReactNode }) {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  return (
    <>
      {online ? null : (
        <View
          accessibilityLiveRegion="polite"
          className="flex-row items-center justify-center gap-2 border-b border-line bg-elevated px-4 pb-1.5"
          style={{ paddingTop: insets.top + 4 }}
        >
          <Icon name="noSignal" size={18} paint="honey" />
          <AppText variant="captionMedium" className="shrink text-ink">
            {copy.offlineBanner.noSignalYoureSeeing}
          </AppText>
        </View>
      )}
      {/* The clock is over the line now, so the pages needn't keep clear of it. */}
      <SafeAreaInsetsContext.Provider value={online ? insets : { ...insets, top: 0 }}>{children}</SafeAreaInsetsContext.Provider>
    </>
  );
}
