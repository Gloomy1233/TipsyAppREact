import React, { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import type { EventCategory } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { useTheme } from "@/theme/ThemeProvider";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { rememberRatio } from "@/utils/photoRatio";
import { Icon } from "@/components/icons/Icon";

export interface PartyPhotoProps {
  /** Left out where only the photo is known, as in a list of chats. */
  category?: EventCategory;
  coverUrl: string | null | undefined;
  width: number;
  height: number;
  /** The size of its sign, for a party without a photo. */
  sign?: number;
  onRatio?: (ratio: number) => void;
  /** My own pick, still on this phone. */
  local?: boolean;
  style?: StyleProp<ViewStyle>;
}

const ANY_PARTY = { icon: "party", paint: "lilac" } as const;

/**
 * A party's photo. Under it is a painted wall with the sign of the kind of
 * party: that shows while the photo is on its way, when it never comes, and
 * for a party that has none. So there is never an empty grey box.
 */
export function PartyPhoto({
  category,
  coverUrl,
  width,
  height,
  sign = Math.min(width, height) * 0.4,
  onRatio,
  local = false,
  style,
}: PartyPhotoProps) {
  const { palette } = useTheme();
  const { icon, paint } = category ? categoryMeta(category) : ANY_PARTY;
  // At night a whole wall of paint shouts.
  const soft = palette.isDark;
  const url = local ? coverUrl : safeMediaUrl(coverUrl);
  // Which one, not whether: rows in a list are used again for another party.
  const [failed, setFailed] = useState<string | null>(null);
  const photo = url && failed !== url ? url : null;

  return (
    <View
      className="items-center justify-center overflow-hidden"
      style={[{ width, height, backgroundColor: soft ? palette.wash[paint] : palette.paint[paint] }, style]}
    >
      <Icon name={icon} size={sign} strokeWidth={sign > 40 ? 1.5 : 2} onPaint={!soft} color={soft ? palette.mark[paint] : undefined} />
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ position: "absolute", width, height }}
          contentFit="cover"
          recyclingKey={photo}
          transition={200}
          onLoad={({ source }) => {
            const ratio = rememberRatio(photo, source.width, source.height);
            if (ratio) onRatio?.(ratio);
          }}
          onError={() => setFailed(photo)}
          accessible={false}
        />
      ) : null}
    </View>
  );
}
