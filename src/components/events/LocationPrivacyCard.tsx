import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Door, type DoorState } from "@/components/door/Door";
import { Icon } from "@/components/icons/Icon";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { paintClass } from "@/theme/palette";
import { deriveEventState } from "@/utils/eventState";
import { useAction } from "@/hooks/useAction";
import { openDirections } from "@/utils/directions";
import { AppText, Button, IconButton, useToast } from "@/components/ui";
import { cn } from "@/utils/cn";

/**
 * The hidden address, as the door it belongs to: closed until you ask, ajar
 * while the host decides, and it swings open with the address in the light.
 *
 * Goes by what was really read, not by who should be able to: an open door
 * without an address helps nobody on the street.
 */
export function LocationPrivacyCard({
  event,
  isInside,
  pending = false,
  onRetry,
}: {
  event: TipsyEvent;
  /** On the guest list, or the host. */
  isInside: boolean;
  /** Asked, and waiting for the host. */
  pending?: boolean;
  onRetry: () => void;
}) {
  const toast = useToast();
  const { address } = event.location;
  const directions = useAction(() => openDirections(event.location), { title: "No maps app answered" });
  const unlocked = !!address;
  const mayKnow = isInside || !event.location.hiddenUntilApproved;
  const over = ["ended", "cancelled"].includes(deriveEventState(event));
  const area = `${event.location.approx.areaLabel}, ${event.location.city}`;

  const [door, title, caption]: [DoorState, string, string] = unlocked
    ? isInside
      ? ["open", "Address unlocked", "Only people on the list can see it."]
      : ["open", "Open address", "The host shares it with everyone."]
    : over
      ? ["dark", "Address closed", "The address is hidden again after the party."]
      : mayKnow
        ? ["closed", "Address didn't load", "Check your signal and try again."]
        : pending
          ? ["ajar", "You knocked", "The address appears here once the host lets you in."]
          : ["closed", "Address hidden", "Revealed once the host approves you."];

  // The door opened while you were standing in front of it.
  const before = useRef(door);
  useEffect(() => {
    if (before.current !== door && door === "open")
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    before.current = door;
  }, [door]);

  const { icon, paint } = categoryMeta(event.category);

  return (
    <View
      className={cn(
        "flex-row items-end gap-5 overflow-hidden rounded-lg pl-5 pr-4 pt-5",
        door === "dark" ? "bg-sunken" : paintClass[paint].wash,
      )}
    >
      <Door
        size={76}
        state={door}
        paint={paint}
        knock={pending}
        sign={<Icon name={icon} size={30} onPaint={door !== "dark"} />}
      >
        <Icon name="place" size={32} paint="coral" onPaint style={{ marginBottom: 26 }} />
      </Door>
      <View className="flex-1 gap-1 self-center pb-5" accessibilityLiveRegion="polite">
        <AppText variant="heading">{title}</AppText>
        {unlocked ? (
          <AppText variant="subheading" selectable>
            {address}
          </AppText>
        ) : (
          <AppText variant="bodyMedium">Around {area}</AppText>
        )}
        <AppText variant="caption">{caption}</AppText>
        {unlocked ? (
          <View className="mt-2.5 flex-row items-center gap-2">
            <Button
              title="Directions"
              variant="secondary"
              icon="map"
              className="shrink px-4"
              onPress={() => directions.run()}
            />
            <IconButton
              icon="copy"
              label="Copy the address"
              onPress={async () => {
                await Clipboard.setStringAsync(address);
                toast.show("success", "Address copied");
              }}
            />
          </View>
        ) : null}
        {!unlocked && mayKnow && !over ? (
          <Button
            title="Try again"
            variant="secondary"
            size="sm"
            icon="retry"
            className="mt-2 self-start"
            onPress={onRetry}
          />
        ) : null}
      </View>
    </View>
  );
}
