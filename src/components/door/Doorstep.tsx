import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { AppText, Button } from "@/components/ui";
import { copy } from "@/copy";
import { RING_OPENS, useEntryInfo } from "@/hooks/useDoor";
import { useNow } from "@/hooks/useNow";
import type { EventMember, TipsyEvent } from "@/types/models";

/** Under the address, for a guest who has it: which bell, and "I'm downstairs" on the night. */
export function Doorstep({ event, membership }: { event: TipsyEvent; membership: EventMember }) {
  const router = useRouter();
  const { info } = useEntryInfo(event.id, true, event);
  const opens = event.startsAt - RING_OPENS;
  const now = useNow(opens, event.endsAt);
  const canRing = now >= opens && now < event.endsAt && !membership.checkedInAt;
  if (!info && !canRing) return null;
  const more = [info?.floor, info?.hint].filter(Boolean).join(". ");
  return (
    <View className="gap-3 rounded-lg bg-sunken p-4">
      {info ? (
        <View>
          <AppText variant="subheading">{info.bell ? copy.atTheDoor.ring(info.bell) : copy.atTheDoor.noNameOnTheBell}</AppText>
          {more ? <AppText variant="caption">{more}</AppText> : null}
        </View>
      ) : null}
      {canRing ? (
        <Button title={copy.atTheDoor.imDownstairs} icon="knock" fullWidth onPress={() => router.push(`/event/${event.id}/door?ring=1`)} />
      ) : null}
    </View>
  );
}
