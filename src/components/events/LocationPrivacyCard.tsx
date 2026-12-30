import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Door, type DoorState } from "@/components/door/Door";
import { Icon } from "@/components/icons/Icon";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { paintClass } from "@/theme/palette";
import { eventDate } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { inKeyHour, keyOpensAt } from "@/utils/night";
import { useAction } from "@/hooks/useAction";
import { openDirections } from "@/utils/directions";
import { AppText, Button, IconButton, useToast } from "@/components/ui";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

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
  const directions = useAction(() => openDirections(event.location), { title: copy.locationPrivacyCard.noMapsAppAnswered });
  const unlocked = !!address;
  const opensAt = keyOpensAt(event);
  const mayKnow = isInside || !event.location.hiddenUntilApproved;
  const over = ["ended", "cancelled"].includes(deriveEventState(event));
  const area = `${event.location.approx.areaLabel}, ${event.location.city}`;

  const [door, title, caption]: [DoorState, string, string] = unlocked
    ? isInside
      ? ["open", copy.locationPrivacyCard.addressUnlocked, copy.locationPrivacyCard.onlyPeopleOnThe]
      : ["open", copy.locationPrivacyCard.openAddress, copy.locationPrivacyCard.theHostSharesIt]
    : over
      ? ["dark", copy.locationPrivacyCard.addressClosed, copy.locationPrivacyCard.theAddressIsHidden]
      : isInside && opensAt && opensAt > Date.now()
        ? ["ajar", copy.locationPrivacyCard.theAddressOpens(eventDate(opensAt, event.timezone)), copy.locationPrivacyCard.onceYouSayYoure]
        : isInside && inKeyHour(event)
          ? ["ajar", copy.locationPrivacyCard.addressStillClosed, copy.locationPrivacyCard.itOpensOnceYou]
          : mayKnow
            ? ["closed", copy.locationPrivacyCard.addressDidntLoad, copy.locationPrivacyCard.checkYourSignalAnd]
            : pending
              ? ["ajar", copy.common.youKnocked, copy.locationPrivacyCard.theAddressAppearsHere]
              : ["closed", copy.locationPrivacyCard.addressHidden, copy.locationPrivacyCard.revealedOnceTheHost];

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
          <AppText variant="bodyMedium">{copy.locationPrivacyCard.around(area)}</AppText>
        )}
        <AppText variant="caption">{caption}</AppText>
        {unlocked ? (
          <View className="mt-2.5 flex-row items-center gap-2">
            <Button
              title={copy.locationPrivacyCard.directions}
              variant="secondary"
              icon="map"
              className="shrink px-4"
              onPress={() => directions.run()}
            />
            <IconButton
              icon="copy"
              label={copy.locationPrivacyCard.copyTheAddress}
              onPress={async () => {
                await Clipboard.setStringAsync(address);
                toast.show("success", copy.locationPrivacyCard.addressCopied);
              }}
            />
          </View>
        ) : null}
        {!unlocked && mayKnow && !over ? (
          <Button
            title={copy.common.tryAgain}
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
