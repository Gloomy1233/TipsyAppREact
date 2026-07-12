import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Heart, MessageCircle, PlayCircle } from "lucide-react-native";
import type { MediaItem } from "@/types/models";
import { compactNumber } from "@/utils/format";
import { AnimatedPressable, AppText } from "@/components/ui";

/**
 * Two-column staggered media wall (Instagram-explore style). Pure layout —
 * no measuring — by alternating aspect ratios into balanced columns.
 */
export function MediaGrid({
  media,
  gap = 8,
}: {
  media: MediaItem[];
  gap?: number;
}) {
  const { width } = useWindowDimensions();
  const colWidth = (width - 40 - gap) / 2;

  const columns: [MediaItem[], MediaItem[]] = [[], []];
  const heights = [0, 0];
  for (const item of media) {
    const target = heights[0] <= heights[1] ? 0 : 1;
    columns[target].push(item);
    heights[target] += colWidth / Math.max(0.5, item.aspectRatio) + gap + 44;
  }

  return (
    <View className="flex-row" style={{ gap }}>
      {columns.map((col, i) => (
        <View key={i} className="flex-1" style={{ gap }}>
          {col.map((item) => (
            <MediaTile key={item.id} item={item} width={colWidth} />
          ))}
        </View>
      ))}
    </View>
  );
}

function MediaTile({ item, width }: { item: MediaItem; width: number }) {
  const router = useRouter();
  const height = width / Math.max(0.5, Math.min(2, item.aspectRatio));

  return (
    <AnimatedPressable
      pressScale={0.97}
      onPress={() => router.push(`/media/${item.id}?eventId=${item.eventId}`)}
      className="overflow-hidden rounded-md border border-line bg-surface"
    >
      <View style={{ width: "100%", height }}>
        <Image
          source={{ uri: item.thumbUrl ?? item.url }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={180}
          recyclingKey={item.id}
        />
        {item.kind === "video" && (
          <View className="absolute inset-0 items-center justify-center">
            <PlayCircle size={36} color="rgba(255,255,255,0.92)" />
          </View>
        )}
      </View>
      <View className="flex-row items-center gap-3 px-2.5 py-2">
        <AppText variant="micro" className="flex-1" numberOfLines={1}>
          @{item.owner.handle}
        </AppText>
        <View className="flex-row items-center gap-1">
          <Heart size={11} color="#FB7185" fill="#FB7185" />
          <AppText variant="micro">{compactNumber(item.likeCount)}</AppText>
        </View>
        {item.commentCount > 0 && (
          <View className="flex-row items-center gap-1">
            <MessageCircle size={11} color="#94A3B8" />
            <AppText variant="micro">{item.commentCount}</AppText>
          </View>
        )}
      </View>
    </AnimatedPressable>
  );
}
