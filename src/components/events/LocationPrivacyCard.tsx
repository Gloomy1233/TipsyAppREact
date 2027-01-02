import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Door, type DoorState } from "@/components/door/Door";
import { Doorstep } from "@/components/door/Doorstep";
import { KnockDots } from "@/components/door/KnockDots";
import { Icon } from "@/components/icons/Icon";
import type { TipsyEvent } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { paintClass } from "@/theme/palette";
import { dayAndTime } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { keyLocksAt, opensWhen } from "@/utils/night";
import { useNow } from "@/hooks/useNow";
import { useAction } from "@/hooks/useAction";
import type { GuestKeyState, KeyStage } from "@/hooks/useKeys";
import { useWillPing } from "@/hooks/usePings";
import { openDirections } from "@/utils/directions";
import { AppText, Button, IconButton, useToast } from "@/components/ui";
import { useMaterial } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";
import { GuestKeyPanel } from "./GuestKeyPanel";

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
  declined = false,
  guest = null,
  knock = null,
  quiet = false,
  onWhosComing,
  onRetry,
}: {
  event: TipsyEvent;
  /** On the guest list, or the host. */
  isInside: boolean;
  /** Asked, and waiting for the host. */
  pending?: boolean;
  /** Asked, and the host said no. */
  declined?: boolean;
  /** How I knocked. Shown while I wait. */
  knock?: number[] | null;
  /** Something larger tells the same news. */
  quiet?: boolean;
  /** On the guest list: how my key stands. */
  guest?: GuestKeyState | null;
  /** For the host of a party with a key hour: to the answers. */
  onWhosComing?: () => void;
  onRetry: () => void;
}) {
  const toast = useToast();
  const { address } = event.location;
  const directions = useAction(() => openDirections(event.location), { title: copy.locationPrivacyCard.noMapsAppAnswered });
  const willPing = useWillPing("parties");
  const unlocked = !!address;
  const mayKnow = isInside || !event.location.hiddenUntilApproved;
  const over = ["ended", "cancelled"].includes(deriveEventState(event));
  const area = `${event.location.approx.areaLabel}, ${event.location.city}`;
  const words = copy.locationPrivacyCard;
  const key = copy.keyHour;
  const now = useNow(event.endsAt, keyLocksAt(event));
  const opens = opensWhen(event, now);
  const locks = event.keyHour ? dayAndTime(keyLocksAt(event), event.timezone) : null;

  type Look = [DoorState, string, string];
  /** What a guest's key says about the door. The rest goes by what was read. */
  const byKey: Partial<Record<KeyStage, Look>> = guest
    ? {
        early: ["ajar", key.yourKeyOpens(opens ?? ""), `${key.youSayIfYoureComing}${willPing ? ` ${key.wellRemindYou}` : ""}`],
        ask: ["ajar", key.stillComing, (guest.key?.askedAgainAt ? key.isCountingHeads : key.sayYesAndHosts)(guest.host)],
        turning: ["ajar", key.turningYourKey, key.theStreetIsOnIts],
        opening: ["ajar", key.openingTheDoor, key.theStreetIsOnIts],
        back: ["dark", key.theKeyIsBack(guest.host), key.theStreetIsClosed],
      }
    : {};
  const known = guest && !guest.loading && !guest.error ? byKey[guest.stage] : undefined;

  const read = (): Look => {
    if (unlocked) {
      if (isInside && !guest && over) return ["open", words.yourAddress, key.noGuestSeesIt];
      if (onWhosComing) return ["open", words.yourAddress, now >= keyLocksAt(event) ? key.noGuestSeesIt : opens ? key.guestsSeeItFrom(opens) : key.guestsWhoSayYes];
      if (isInside) return ["open", guest ? words.addressUnlocked : words.yourAddress, guest && locks ? key.closes(locks) : words.onlyPeopleOnThe];
      return ["open", words.openAddress, words.theHostSharesIt];
    }
    if (over) return ["dark", words.addressClosed, words.theAddressIsHidden];
    if (mayKnow) return ["closed", words.addressDidntLoad, words.checkYourSignalAnd];
    if (pending) return ["ajar", copy.common.youKnocked, event.keyHour ? key.onceYoureIn(opens) : words.theAddressAppearsHere];
    if (declined) return ["closed", words.addressHidden, words.onlyWhoGetsIn];
    return ["closed", words.addressHidden, event.keyHour ? key.opensOnTheDay(opens) : words.revealedOnceTheHost];
  };
  const [door, title, caption] = known ?? read();

  // The door opened while you were standing in front of it.
  const before = useRef(door);
  useEffect(() => {
    if (before.current !== door && door === "open" && !quiet)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    before.current = door;
  }, [door, quiet]);

  const { icon, paint } = categoryMeta(event.category);
  const material = useMaterial();

  return (
    <View className={cn("overflow-hidden rounded-lg", door === "dark" ? "bg-sunken" : paintClass[paint].wash)}>
      {/* A door stands on the floor of the card. A tile hangs beside the words. */}
      <View className={cn("flex-row gap-5 pl-5 pr-4 pt-5", material ? "items-start" : "items-end")}>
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
          <View className="flex-row items-center gap-1">
            <AppText variant="heading" className="flex-1">
              {title}
            </AppText>
            <InfoButton topic="address" />
          </View>
          {pending && knock ? <KnockDots knock={knock} label={copy.knock.yours(knock.length + 1)} /> : null}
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
          {!unlocked && mayKnow && !over && !known ? (
            <Button
              title={copy.common.tryAgain}
              variant="secondary"
              size="sm"
              icon="retry"
              className="mt-2 self-start"
              onPress={() => {
                  guest?.retry();
                  onRetry();
                }}
            />
          ) : null}
        </View>
      </View>
      {unlocked && guest && !over ? <Doorstep event={event} /> : null}
      {guest ? <GuestKeyPanel event={event} guest={guest} /> : null}
      {onWhosComing ? (
        <View className="px-5 pb-5">
          <Button title={key.whosComing} icon="people" variant="secondary" size="sm" className="self-start" onPress={onWhosComing} />
        </View>
      ) : null}
    </View>
  );
}
