import React, { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import type { EventCategory } from "@/types/models";
import { categoryMeta } from "@/constants/events";
import { duration, ease } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { Icon } from "@/components/icons/Icon";
import { arch } from "./Door";

export interface PartyDoorProps {
  /** Left out where only the photo is known, as in a list of chats. */
  category?: EventCategory;
  coverUrl: string | null | undefined;
  width: number;
  height: number;
  /** The lights are on. */
  live?: boolean;
  /** Swings open onto the photo, once it has arrived. Off in lists, where rows are reused. */
  swings?: boolean;
  /** How round the top is. A full arch if left out. */
  crown?: number;
}

const ANY_PARTY = { icon: "party", paint: "lilac" } as const;

/**
 * A party's front door. Closed and painted while the photo is on its way, then
 * it swings open onto it. Without a photo it stays closed, with the sign of
 * the kind of party on it, so there is never an empty grey box.
 */
export function PartyDoor({
  category,
  coverUrl,
  width,
  height,
  live = false,
  swings = false,
  crown = width / 2,
}: PartyDoorProps) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const { icon, paint } = category ? categoryMeta(category) : ANY_PARTY;
  const url = safeMediaUrl(coverUrl);
  // Which one, not whether: rows in a list are used again for another party.
  const [failed, setFailed] = useState<string | null>(null);
  const photo = url && failed !== url ? url : null;
  const shut = useSharedValue(1);

  const frame = live ? 2.5 : 0;
  const shape = {
    ...arch(width, 6),
    borderTopLeftRadius: crown,
    borderTopRightRadius: crown,
  };
  const leaf = useAnimatedStyle(() => ({
    opacity: reduced || !swings ? shut.get() : shut.get() < 0.02 ? 0 : 1,
    transform: [
      { perspective: width * 3 },
      { rotateY: reduced || !swings ? "0deg" : `${(1 - shut.get()) * 88}deg` },
    ],
  }));
  const open = () =>
    shut.set(
      swings
        ? withDelay(120, withTiming(0, { duration: duration.door, easing: ease.inOut }))
        : withTiming(0, { duration: duration.quick }),
    );

  return (
    <View
      style={[
        shape,
        {
          width,
          height,
          overflow: "hidden",
          backgroundColor: photo ? palette.onPaint : palette.paint[paint],
          borderWidth: frame,
          borderBottomWidth: 0,
          borderColor: palette.paint.honey,
        },
      ]}
    >
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          recyclingKey={photo}
          onLoad={open}
          onError={() => setFailed(photo)}
          accessible={false}
        />
      ) : null}
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: palette.paint[paint],
            transformOrigin: ["0%", "50%", 0],
            alignItems: "center",
            justifyContent: "center",
          },
          photo ? leaf : null,
        ]}
      >
        <Icon name={icon} size={Math.min(width, height) * 0.36} strokeWidth={1.75} onPaint />
        <View
          style={{
            position: "absolute",
            right: width * 0.07,
            top: height * 0.56,
            width: Math.max(5, width * 0.045),
            height: Math.max(5, width * 0.045),
            borderRadius: width,
            backgroundColor: palette.onPaint,
          }}
        />
      </Animated.View>
    </View>
  );
}
