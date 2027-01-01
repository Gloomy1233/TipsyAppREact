import React from "react";
import { View } from "react-native";
import type { TipsyEvent } from "@/types/models";
import { Icon } from "@/components/icons/Icon";
import { placesLeft } from "@/utils/eventState";
import { AppText, AvatarGroup, type AvatarGroupProps, Card } from "@/components/ui";
import { Windows } from "./GuestMeter";
import { copy } from "@/copy";

/** How full the house is, large: the first thing you want to know about a party. */
export function GuestHouse({
  event,
  guests,
  over,
  note,
}: {
  event: TipsyEvent;
  guests: AvatarGroupProps["people"];
  over: boolean;
  /** What only some may know: who is waiting, who is in. */
  note?: string;
}) {
  const { approved } = event.counts;
  const left = placesLeft(event);
  const alone = approved <= 1;
  // Called off: nobody was there.
  const cancelled = event.status === "cancelled";
  const title = cancelled
    ? alone
      ? copy.guestHouse.nobodyWasOnThe
      : copy.guestHouse.wereOnTheList(approved)
    : over
      ? alone
        ? copy.guestHouse.nobodyElseCame
        : copy.guestHouse.ofWereThere(approved, event.capacity)
      : alone
        ? copy.guestHouse.nobodyOnTheList
        : copy.guestHouse.ofGoing(approved, event.capacity);
  const detail = over
    ? null
    : left === 0
      ? copy.guestHouse.noPlacesLeft
      : copy.guestHouse.left(left, alone);

  return (
    <Card className="gap-3.5 p-4">
      <View className="flex-row items-center gap-3">
        <Icon name="people" size={26} />
        <View className="flex-1">
          <AppText variant="subheading">{title}</AppText>
          {detail || note ? (
            <AppText variant="caption">{[detail, note].filter(Boolean).join(". ")}</AppText>
          ) : null}
        </View>
        <AvatarGroup people={guests} total={approved} max={3} />
      </View>
      {over ? null : <Windows event={event} width="100%" size={8} />}
    </Card>
  );
}
