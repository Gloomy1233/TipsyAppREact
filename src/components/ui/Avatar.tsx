import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BadgeCheck } from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { initials } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";

type Size = "xs" | "sm" | "md" | "lg" | "xl" | "hero";

const sizePx: Record<Size, number> = {
  xs: 28,
  sm: 36,
  md: 44,
  lg: 56,
  xl: 72,
  hero: 96,
};

export interface AvatarProps {
  uri: string | null | undefined;
  name: string;
  size?: Size;
  /** Gradient story ring. */
  ring?: boolean;
  /** Dim ring for seen stories. */
  ringSeen?: boolean;
  verified?: boolean;
  online?: boolean;
  className?: string;
}

export function Avatar({
  uri,
  name,
  size = "md",
  ring = false,
  ringSeen = false,
  verified = false,
  online = false,
  className,
}: AvatarProps) {
  const { palette } = useTheme();
  const px = sizePx[size];
  const ringPad = ring ? 3 : 0;
  const outer = px + ringPad * 2 + (ring ? 4 : 0);

  const remoteUri = safeMediaUrl(uri);
  const core = remoteUri ? (
    <Image
      source={{ uri: remoteUri }}
      style={{ width: px, height: px, borderRadius: px / 2 }}
      contentFit="cover"
      transition={150}
      recyclingKey={remoteUri}
    />
  ) : (
    <LinearGradient
      colors={palette.gradientBrand}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: px,
        height: px,
        borderRadius: px / 2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <AppText
        variant="bodySemibold"
        className="text-white"
        style={{ fontSize: px * 0.36 }}
      >
        {initials(name)}
      </AppText>
    </LinearGradient>
  );

  return (
    <View className={cn("relative", className)} style={{ width: outer, height: outer }}>
      {ring ? (
        <LinearGradient
          colors={
            ringSeen
              ? [palette.inkFaint, palette.inkFaint]
              : palette.gradientSunset
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: outer,
            height: outer,
            borderRadius: outer / 2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            className="bg-app items-center justify-center"
            style={{
              width: px + ringPad * 2,
              height: px + ringPad * 2,
              borderRadius: (px + ringPad * 2) / 2,
            }}
          >
            {core}
          </View>
        </LinearGradient>
      ) : (
        core
      )}
      {verified && (
        <View
          className="absolute items-center justify-center rounded-full bg-app"
          style={{
            right: -2,
            bottom: -2,
            width: px * 0.42,
            height: px * 0.42,
          }}
        >
          <BadgeCheck
            size={px * 0.38}
            color={palette.info}
            fill={palette.isDark ? "#0A0A14" : "#FFFFFF"}
          />
        </View>
      )}
      {online && !verified && (
        <View
          className="absolute rounded-full border-2 border-app bg-success"
          style={{
            right: 0,
            bottom: 0,
            width: px * 0.3,
            height: px * 0.3,
          }}
        />
      )}
    </View>
  );
}
