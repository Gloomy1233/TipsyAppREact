import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { KnockDots } from "@/components/door/KnockDots";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AppText, Badge, Button, IconButton, Sheet } from "@/components/ui";
import { copy } from "@/copy";
import { useKnockPlayer } from "@/hooks/useKnock";
import { useTheme } from "@/theme/ThemeProvider";
import type { PaintName } from "@/theme/palette";

export type Topic = keyof typeof copy.explain.topics;
type Need = keyof typeof copy.explain.need;

/** What the words can't say: its sign, its color, and whether you have to. */
export const TOPICS: Record<Topic, { icon: IconName; paint: PaintName; need: Need }> = {
  ask: { icon: "addPerson", paint: "coral", need: "needed" },
  knock: { icon: "knock", paint: "lilac", need: "optional" },
  address: { icon: "lock", paint: "pool", need: "automatic" },
  codes: { icon: "key", paint: "honey", need: "optional" },
  jobs: { icon: "star", paint: "pistachio", need: "optional" },
  downstairs: { icon: "bell", paint: "coral", need: "optional" },
  live: { icon: "live", paint: "honey", need: "optional" },
  games: { icon: "dice", paint: "rose", need: "optional" },
  ending: { icon: "music", paint: "lilac", need: "host" },
  neighbours: { icon: "mail", paint: "pool", need: "host" },
  pings: { icon: "bell", paint: "pistachio", need: "optional" },
  stories: { icon: "camera", paint: "rose", need: "optional" },
};

/** Knock, knock-knock-knock. */
const SAMPLE = [420, 170, 170];

function TryAKnock() {
  const { play, stop, playing, at } = useKnockPlayer();
  return (
    <View className="flex-row items-center gap-4 rounded-lg bg-brand-soft p-4">
      <Button
        title={playing ? copy.explain.stop : copy.explain.feelOne}
        icon={playing ? "pause" : "play"}
        variant="secondary"
        size="sm"
        onPress={() => (playing ? stop() : play(SAMPLE))}
      />
      <KnockDots knock={SAMPLE} at={at} width={120} />
    </View>
  );
}

/** One feature in plain words: what it is, whether you have to, how it goes and why it is there. */
export function ExplainSheet({ topic, visible, onClose }: { topic: Topic; visible: boolean; onClose: () => void }) {
  const { palette } = useTheme();
  const { title, what, steps, why } = copy.explain.topics[topic];
  const { icon, paint, need } = TOPICS[topic];
  return (
    <Sheet visible={visible} onClose={onClose} label={title}>
      <ScrollView className="shrink" bounces={false} showsVerticalScrollIndicator={false} contentContainerClassName="gap-5">
        <View className="flex-row items-center gap-4">
          <View
            className="h-14 w-14 items-center justify-center rounded-lg"
            style={{ backgroundColor: palette.paint[paint] }}
          >
            <Icon name={icon} size={28} onPaint />
          </View>
          <View className="flex-1 gap-1.5">
            <AppText variant="heading">{title}</AppText>
            <Badge label={copy.explain.need[need]} tone={need === "needed" ? "warning" : "neutral"} />
          </View>
        </View>
        <AppText>{what}</AppText>
        {topic === "knock" ? <TryAKnock /> : null}
        <View className="gap-3">
          {steps.map((step, i) => (
            <View key={step} className="flex-row gap-3">
              <View className="h-6 w-6 items-center justify-center rounded-full bg-sunken">
                <AppText variant="micro" maxFontSizeMultiplier={1.2} className="text-ink">
                  {i + 1}
                </AppText>
              </View>
              <AppText variant="caption" className="flex-1 pt-0.5 text-ink">
                {step}
              </AppText>
            </View>
          ))}
        </View>
        <View className="gap-1">
          <AppText variant="label">{copy.explain.why}</AppText>
          <AppText variant="caption">{why}</AppText>
        </View>
        <Button title={copy.explain.gotIt} size="lg" fullWidth onPress={onClose} />
      </ScrollView>
    </Sheet>
  );
}

/** The small "i" beside a feature. */
export function InfoButton({ topic, look = "plain" }: { topic: Topic; look?: "plain" | "glass" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        icon="info"
        label={copy.explain.whatIs(copy.explain.topics[topic].title)}
        look={look}
        size={look === "glass" ? 48 : 36}
        iconSize={20}
        onPress={() => setOpen(true)}
      />
      <ExplainSheet topic={topic} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
