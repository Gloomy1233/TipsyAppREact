import React from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useFrame } from "@/hooks/useFrame";
import { Icon } from "@/components/icons/Icon";
import type { MediaItem } from "@/types/models";
import { useTheme } from "@/theme/ThemeProvider";
import { compactNumber } from "@/utils/format";
import { AnimatedPressable, AppText } from "@/components/ui";
import { copy } from "@/copy";

const SIDE = 20;
const GAP = 8;

/** Over a wall with something on it: the same pictures one by one, as large as the screen. */
export function PlayAll({ eventId, count }: { eventId: string; count: number }) {
  const router = useRouter();
  if (count < 2) return null;
  return (
    <AnimatedPressable
      accessibilityLabel={copy.clips.watchAll}
      pressScale={0.98}
      haptic="light"
      onPress={() => router.push(`/event/${eventId}/clips`)}
      className="mb-3 min-h-[60px] flex-row items-center gap-3 rounded-lg bg-brand px-4 py-3"
    >
      <Icon name="play" size={26} onPaint />
      <View className="flex-1">
        <AppText variant="bodySemibold" className="text-on-paint">
          {copy.clips.watchAll}
        </AppText>
        <AppText variant="caption" className="text-on-paint">
          {copy.clips.oneByOne}
        </AppText>
      </View>
    </AnimatedPressable>
  );
}

interface Props {
  media: MediaItem[];
  header?: React.ReactElement;
  empty: React.ReactElement;
  onEndReached?: () => void;
  paddingBottom?: number;
}

/** No tile gets narrower than half a phone, and no wall has more than five. */
const columnsOf = (width: number) => Math.min(5, Math.max(2, Math.floor(width / 230)));

/** Staggered photo wall, two columns on a phone. Scrolls by itself, and only draws what is on screen. */
export function MediaGrid({ media, header, empty, onEndReached, paddingBottom = 60 }: Props) {
  const { width } = useFrame();
  const columns = columnsOf(width);
  const colWidth = (width - 2 * SIDE - (columns - 1) * GAP) / columns;

  return (
    <FlashList
      data={media}
      masonry
      numColumns={columns}
      keyExtractor={(m) => m.id}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => <MediaTile item={item} width={colWidth} />}
      ListHeaderComponent={header && <View style={{ paddingHorizontal: GAP / 2 }}>{header}</View>}
      ListEmptyComponent={empty}
      onEndReached={onEndReached}
      contentContainerStyle={{ paddingHorizontal: SIDE - GAP / 2, paddingTop: 8, paddingBottom }}
    />
  );
}

const MediaTile = React.memo(function MediaTile({
  item,
  width,
}: {
  item: MediaItem;
  width: number;
}) {
  const router = useRouter();
  const { palette } = useTheme();
  const height = width / Math.max(0.5, Math.min(2, item.aspectRatio));

  return (
    <View style={{ paddingHorizontal: GAP / 2, paddingBottom: GAP }}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={copy.mediaGrid.by(item.kind === "video", item.owner.displayName)}
        pressScale={0.97}
        onPress={() => router.push(`/media/${item.id}?eventId=${item.eventId}`)}
        className="overflow-hidden rounded-md border border-edge bg-surface"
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
              <View className="h-12 w-12 items-center justify-center rounded-md bg-black/55">
                <Icon name="play" size={26} color={palette.onPhoto} paint={null} />
              </View>
            </View>
          )}
        </View>
        <View className="flex-row items-center gap-3 px-2.5 py-2">
          <AppText variant="micro" className="flex-1" numberOfLines={1}>
            @{item.owner.handle}
          </AppText>
          <View className="flex-row items-center gap-1">
            <Icon name="heart" size={16} />
            <AppText variant="micro">{compactNumber(item.likeCount)}</AppText>
          </View>
          {item.commentCount > 0 && (
            <View className="flex-row items-center gap-1">
              <Icon name="chats" size={16} />
              <AppText variant="micro">{item.commentCount}</AppText>
            </View>
          )}
        </View>
      </AnimatedPressable>
    </View>
  );
});
