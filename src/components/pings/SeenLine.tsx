import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { Icon } from "@/components/icons/Icon";
import { AppText } from "@/components/ui";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

/**
 * Whether the host has looked yet. No time and no reminder button: it should
 * calm the guest, not push the host. The eye opens in the moment it happens.
 */
export function SeenLine({ host, seen, className }: { host: string; seen: boolean; className?: string }) {
  const before = useRef(seen);
  useEffect(() => {
    if (seen && !before.current) Haptics.selectionAsync();
    before.current = seen;
  }, [seen]);
  return (
    <View className={cn("flex-row items-center gap-1.5", className)} accessibilityLiveRegion="polite">
      {/* Another key, so the open eye blinks when it takes the place of the closed one. */}
      <Icon key={String(seen)} name={seen ? "show" : "hide"} size={18} playOnMount={seen !== before.current} />
      <AppText variant="caption" className="shrink">
        {seen ? copy.pings.hasSeenIt(host) : copy.pings.hasntSeenIt(host)}
      </AppText>
    </View>
  );
}
