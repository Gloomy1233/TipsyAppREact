import React, { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import type { EventCategory } from "@/types/models";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { rememberRatio } from "@/utils/photoRatio";
import { PartyPoster } from "./PartyPoster";

export interface PartyPhotoProps {
  /** Left out where only the photo is known, as in a list of chats. */
  category?: EventCategory;
  coverUrl: string | null | undefined;
  width: number;
  height: number;
  /** The party's id, so that its poster keeps its colors. */
  seed?: string;
  onRatio?: (ratio: number) => void;
  /** My own pick, still on this phone. */
  local?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * A party's photo. Under it hangs a poster for the kind of party: that shows while the photo is on its way, when it never comes, and
 * for a party that has none. So there is never an empty grey box.
 */
export function PartyPhoto({
  category,
  coverUrl,
  width,
  height,
  seed,
  onRatio,
  local = false,
  style,
}: PartyPhotoProps) {
  const url = local ? coverUrl : safeMediaUrl(coverUrl);
  // Which one, not whether: rows in a list are used again for another party.
  const [failed, setFailed] = useState<string | null>(null);
  const photo = url && failed !== url ? url : null;

  return (
    <View
      className="overflow-hidden"
      style={[{ width, height }, style]}
    >
      <PartyPoster category={category} seed={seed} />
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
