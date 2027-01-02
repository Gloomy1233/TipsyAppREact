import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AppText, Badge, Button, IconButton, Sheet } from "@/components/ui";
import { copy } from "@/copy";
import { useTheme } from "@/theme/ThemeProvider";
import type { PaintName } from "@/theme/palette";

export type Topic = keyof typeof copy.explain.topics;
type Need = keyof typeof copy.explain.need;

/** What the words can't say: its sign, its color, and whether you have to. */
export const TOPICS: Record<Topic, { icon: IconName; paint: PaintName; need: Need }> = {
  ask: { icon: "addPerson", paint: "coral", need: "needed" },
  address: { icon: "lock", paint: "pool", need: "automatic" },
  codes: { icon: "key", paint: "honey", need: "optional" },
  jobs: { icon: "star", paint: "pistachio", need: "optional" },
  downstairs: { icon: "bell", paint: "coral", need: "optional" },
  live: { icon: "live", paint: "honey", need: "optional" },
  meet: { icon: "sparkle", paint: "pistachio", need: "optional" },
  games: { icon: "dice", paint: "rose", need: "optional" },
  ending: { icon: "music", paint: "lilac", need: "host" },
  neighbours: { icon: "mail", paint: "pool", need: "host" },
  reviews: { icon: "heart", paint: "rose", need: "optional" },
  pings: { icon: "bell", paint: "pistachio", need: "optional" },
  stories: { icon: "camera", paint: "rose", need: "optional" },
};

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
