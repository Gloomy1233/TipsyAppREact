import React from "react";
import { View } from "react-native";
import { Lock, MapPin, Unlock } from "lucide-react-native";
import * as Clipboard from "expo-clipboard";
import type { TipsyEvent } from "@/types/models";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText, Card, useToast, AnimatedPressable } from "@/components/ui";

/**
 * The hidden-address system, visualized. Approved guests see the exact
 * address; everyone else sees the approximate area + a lock explainer.
 */
export function LocationPrivacyCard({
  event,
  isApproved,
  isHost,
}: {
  event: TipsyEvent;
  isApproved: boolean;
  isHost: boolean;
}) {
  const { palette } = useTheme();
  const toast = useToast();
  const unlocked =
    isHost || isApproved || !event.location.hiddenUntilApproved;
  const address = event.location.address;

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-center gap-3">
        <View
          className={`h-10 w-10 items-center justify-center rounded-full ${
            unlocked ? "bg-success-soft" : "bg-warning-soft"
          }`}
        >
          {unlocked ? (
            <Unlock size={18} color={palette.success} />
          ) : (
            <Lock size={18} color={palette.warning} />
          )}
        </View>
        <View className="flex-1">
          <AppText variant="subheading">
            {unlocked ? "Address unlocked" : "Address hidden"}
          </AppText>
          <AppText variant="caption">
            {unlocked
              ? "You can see the exact location."
              : "Revealed once the host approves you."}
          </AppText>
        </View>
      </View>

      {unlocked && address ? (
        <AnimatedPressable
          onPress={async () => {
            await Clipboard.setStringAsync(address);
            toast.show("success", "Address copied");
          }}
          className="flex-row items-center gap-2.5 rounded-md bg-sunken px-4 py-3"
        >
          <MapPin size={16} color={palette.brand} />
          <AppText variant="bodyMedium" className="flex-1">
            {address}
          </AppText>
          <AppText variant="micro" className="text-brand">
            Copy
          </AppText>
        </AnimatedPressable>
      ) : (
        <View className="flex-row items-center gap-2.5 rounded-md bg-sunken px-4 py-3">
          <MapPin size={16} color={palette.inkFaint} />
          <AppText variant="bodyMedium" className="flex-1 text-ink-dim">
            ~ {event.location.approx.areaLabel}, {event.location.city}
          </AppText>
        </View>
      )}
    </Card>
  );
}
