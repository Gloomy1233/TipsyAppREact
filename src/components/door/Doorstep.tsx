import React from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText } from "@/components/ui";
import { copy } from "@/copy";
import { useEntryInfo } from "@/hooks/useDoor";
import type { TipsyEvent } from "@/types/models";

/** In the address card, for a guest who has the address: which bell, which floor. Nothing when the host wrote nothing. */
export function Doorstep({ event }: { event: TipsyEvent }) {
  const { info } = useEntryInfo(event.id, true, event);
  if (!info) return null;
  const more = [info.floor, info.hint].filter(Boolean).join(". ");
  return (
    <View className="mx-5 mb-5 flex-row items-start gap-3 border-t border-line-strong pt-4">
      <Icon name="bell" size={24} />
      <View className="flex-1">
        <AppText variant="bodyMedium">{info.bell ? copy.atTheDoor.ring(info.bell) : copy.atTheDoor.noNameOnTheBell}</AppText>
        {more ? <AppText variant="caption">{more}</AppText> : null}
      </View>
    </View>
  );
}
