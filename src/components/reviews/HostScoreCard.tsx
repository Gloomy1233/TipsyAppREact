import React from "react";
import { View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import { AppText, Card, SectionHeading, Trait } from "@/components/ui";
import { copy } from "@/copy";
import { useTheme } from "@/theme/ThemeProvider";
import type { HostScore } from "@/types/models";
import { likedMost } from "@/utils/reviews";

/** One line about a host, for a row: what guests say, or how often they hosted. */
export function hostLine(score: HostScore | null | undefined, hosted: number): string {
  const words = copy.reviews.score;
  if (score) return words.short(score.again, score.of);
  return hosted > 0 ? words.hosted(hosted) : words.newHost;
}

/** What guests say about a host: who would come again, and what they liked. No stars. */
export function HostScoreCard({ score }: { score: HostScore | null | undefined }) {
  const words = copy.reviews;
  const { palette } = useTheme();
  const part = score ? score.again / Math.max(1, score.of) : 0;
  return (
    <View className="gap-3">
      <SectionHeading title={words.score.title} icon="heart" aside={<InfoButton topic="reviews" />} />
      <Card className="gap-3 p-4">
        <AppText variant="subheading">{score ? words.score.again(score.again, score.of) : words.score.newHost}</AppText>
        {score ? (
          <>
            <View className="h-2.5 overflow-hidden rounded-full bg-sunken" importantForAccessibility="no-hide-descendants">
              <View className="h-full rounded-full" style={{ width: `${Math.round(part * 100)}%`, backgroundColor: palette.mark.pistachio }} />
            </View>
            {likedMost(score).length ? (
              <View className="flex-row flex-wrap gap-x-5 gap-y-2">
                {likedMost(score).map((g) => (
                  <Trait key={g} icon="check" label={words.goods[g]} />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <AppText variant="caption">{words.score.newHostNote}</AppText>
        )}
      </Card>
    </View>
  );
}
