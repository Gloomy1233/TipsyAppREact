import React from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText, Card } from "@/components/ui";
import type { TipsyEvent } from "@/types/models";
import type { countHeads } from "@/utils/night";
import { inKeyHour, opensWhen } from "@/utils/night";
import { copy } from "@/copy";

const words = copy.keyHour;

/** For the host: who can see the address now, and for how many to cook. */
export function HeadCount({
  event,
  heads: { coming, silent, friends },
  now,
}: {
  event: TipsyEvent;
  heads: ReturnType<typeof countHeads>;
  now: number;
}) {
  const open = inKeyHour(event, now);
  const opens = opensWhen(event, now);
  const seeing = open ? coming.length : 0;
  const sure = coming.length + friends.coming;
  const more = silent.length + friends.silent;
  return (
    <Card className="flex-row items-start gap-3.5 p-4">
      <Icon name={seeing > 0 ? "show" : "lock"} size={30} play={seeing} />
      <View className="flex-1 gap-1" accessibilityLiveRegion="polite">
        <AppText variant="subheading">{words.canSeeYourAddress(seeing)}</AppText>
        <AppText variant="caption">
          {opens
            ? words.keysOpen(opens)
            : !open
              ? words.keysAreBack
              : sure > 0
                ? words.headsForSure(sure, more)
                : words.nobodySaidYet(more)}
        </AppText>
      </View>
    </Card>
  );
}
