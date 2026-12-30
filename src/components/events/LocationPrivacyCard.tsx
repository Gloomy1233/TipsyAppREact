import React from "react";
import { View } from "react-native";
import { Lock, MapPin, Unlock } from "lucide-react-native";
import * as Clipboard from "expo-clipboard";
import type { TipsyEvent } from "@/types/models";
import { useTheme } from "@/theme/ThemeProvider";
import { deriveEventState } from "@/utils/eventState";
import { AppText, Card, useToast, AnimatedPressable } from "@/components/ui";

/**
 * The hidden-address system, visualized. Goes by what was really read, not by
 * who should be able to: "unlocked" without an address helps nobody at the door.
 */
export function LocationPrivacyCard({
  event,
  isInside,
  onRetry,
}: {
  event: TipsyEvent;
  /** On the guest list, or the host. */
  isInside: boolean;
  onRetry: () => void;
}) {
  const { palette } = useTheme();
  const toast = useToast();
  const { address } = event.location;
  const unlocked = !!address;
  const mayKnow = isInside || !event.location.hiddenUntilApproved;
  const over = ["ended", "cancelled"].includes(deriveEventState(event));
  const [title, caption] = unlocked
    ? isInside
      ? ["Address unlocked", "You can see the exact location."]
      : ["Open address", "The host shares it with everyone."]
    : !mayKnow
      ? ["Address hidden", "Revealed once the host approves you."]
      : over
        ? ["Address closed", "The address is hidden again after the party."]
        : ["Address didn't load", "Check your signal, then tap to try again."];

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
            {title}
          </AppText>
          <AppText variant="caption">
            {caption}
          </AppText>
        </View>
      </View>

      {unlocked ? (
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
        <AnimatedPressable
          disabled={!mayKnow || over}
          onPress={onRetry}
          className="flex-row items-center gap-2.5 rounded-md bg-sunken px-4 py-3"
        >
          <MapPin size={16} color={palette.inkFaint} />
          <AppText variant="bodyMedium" className="flex-1 text-ink-dim">
            ~ {event.location.approx.areaLabel}, {event.location.city}
          </AppText>
          {mayKnow && !over && (
            <AppText variant="micro" className="text-brand">
              Try again
            </AppText>
          )}
        </AnimatedPressable>
      )}
    </Card>
  );
}
