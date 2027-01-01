import React from "react";
import { View } from "react-native";
import { Nudge } from "@/components/door/Nudge";
import { Icon } from "@/components/icons/Icon";
import { KnockDots } from "@/components/door/KnockDots";
import { AnimatedPressable, AppText } from "@/components/ui";
import { copy } from "@/copy";
import type { useKnockPlayer } from "@/hooks/useKnock";
import { cleanKnock } from "@/utils/knock";

/** How a guest knocked. A tap plays it in the host's hand; it never plays by itself. */
export function KnockButton({
  knock,
  name,
  player: { play, stop, playing, at, push },
}: {
  knock: number[];
  /** First name. */
  name: string;
  player: ReturnType<typeof useKnockPlayer>;
}) {
  const clean = cleanKnock(knock) ?? [];
  return (
    <AnimatedPressable
      accessibilityLabel={copy.knock.play(name, clean.length + 1)}
      className="min-h-12 flex-row flex-wrap content-center items-center gap-x-3 gap-y-1 self-start rounded-md border border-line-strong bg-surface py-1.5 pl-3 pr-4"
      onPress={() => (playing ? stop() : play(clean))}
    >
      <Nudge push={push}>
        <Icon name={playing ? "pause" : "play"} size={20} active />
      </Nudge>
      <AppText variant="captionMedium" className="text-ink">
        {copy.knock.knockOf(name)}
      </AppText>
      <View className="justify-center">
        <KnockDots knock={clean} at={at} />
      </View>
    </AnimatedPressable>
  );
}
