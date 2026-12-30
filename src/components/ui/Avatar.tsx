import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { Icon } from "@/components/icons/Icon";
import { useTheme } from "@/theme/ThemeProvider";
import { PAINT_NAMES, type PaintName } from "@/theme/palette";
import { initials } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { copy } from "@/copy";

type Size = "xs" | "sm" | "md" | "lg" | "xl" | "hero";

const sizePx: Record<Size, number> = { xs: 28, sm: 36, md: 44, lg: 60, xl: 76, hero: 100 };

/** Always the same paint for the same person. */
const paintOf = (name: string): PaintName => {
  let sum = 0;
  for (const c of name) sum += c.codePointAt(0) ?? 0;
  return PAINT_NAMES[sum % PAINT_NAMES.length];
};

export interface AvatarProps {
  uri: string | null | undefined;
  name: string;
  size?: Size;
  /** Has a story. */
  ring?: boolean;
  /** The story was seen: the light is out. */
  ringSeen?: boolean;
  verified?: boolean;
  online?: boolean;
  /** Just chosen on this phone, not uploaded yet. */
  picked?: boolean;
  /** On its own it says who this is. Left silent where the name stands beside it. */
  label?: string;
  className?: string;
}

/** A person. Always a circle, like someone seen through a peephole. */
export function Avatar({
  uri,
  name,
  size = "md",
  ring = false,
  ringSeen = false,
  verified = false,
  online = false,
  picked = false,
  label,
  className,
}: AvatarProps) {
  const { palette } = useTheme();
  const px = sizePx[size];
  const ringWidth = ring ? 3 : 0;
  const outer = px + (ring ? (ringWidth + 3) * 2 : 0);
  const remoteUri = picked ? uri : safeMediaUrl(uri);

  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
      className={cn("items-center justify-center", className)}
      style={{
        width: outer,
        height: outer,
        borderRadius: outer / 2,
        borderWidth: ringWidth,
        borderColor: ringSeen ? palette.lineStrong : palette.isDark ? palette.paint.honey : palette.mark.coral,
      }}
    >
      {/* Under the photo too: it shows while the photo loads, and if it never does. */}
      <View
        className="items-center justify-center overflow-hidden"
        style={{
          width: px,
          height: px,
          borderRadius: px / 2,
          backgroundColor: palette.paint[paintOf(name)],
        }}
      >
        <AppText
          className="font-display text-on-paint"
          allowFontScaling={false}
          style={{ fontSize: px * 0.46, lineHeight: px * 0.56 }}
        >
          {initials(name)}
        </AppText>
        {remoteUri ? (
          <Image
            source={{ uri: remoteUri }}
            style={{ position: "absolute", width: px, height: px }}
            contentFit="cover"
            transition={150}
            recyclingKey={remoteUri}
            accessible={false}
          />
        ) : null}
      </View>
      {verified ? (
        <View
          className="absolute items-center justify-center rounded-full bg-surface"
          style={{ right: -3, bottom: -3, width: px * 0.44, height: px * 0.44 }}
        >
          <Icon name="verified" size={px * 0.38} strokeWidth={2.2} />
        </View>
      ) : online ? (
        <View
          className="absolute rounded-full border-2 border-app bg-success"
          style={{ right: 0, bottom: 0, width: px * 0.3, height: px * 0.3 }}
        />
      ) : null}
    </View>
  );
}

export interface AvatarGroupProps {
  people: { key: string; avatarUrl: string | null | undefined; displayName: string }[];
  /** Everyone, also those not in the list. */
  total?: number;
  max?: number;
  size?: "xs" | "sm" | "md";
  className?: string;
}

/** The first few people, and how many more. */
export function AvatarGroup({ people, total = people.length, max = 5, size = "sm", className }: AvatarGroupProps) {
  const shown = people.slice(0, max);
  const more = total - shown.length;
  const px = sizePx[size];
  // A guest list you may not see has a count but no faces, and the count is already in the text.
  if (!shown.length) return null;
  const names = shown.map((p) => p.displayName.split(" ")[0]).join(", ");
  return (
    <View
      accessible
      accessibilityLabel={more > 0 ? copy.avatar.andMore(names, more) : names}
      className={cn("flex-row items-center", className)}
    >
      {shown.map((p, i) => (
        <View
          key={p.key}
          className="rounded-full border-2 border-app bg-app"
          style={{ marginLeft: i === 0 ? -2 : -px * 0.3 }}
        >
          <Avatar uri={p.avatarUrl} name={p.displayName} size={size} />
        </View>
      ))}
      {more > 0 ? (
        <AppText variant="captionMedium" className="ml-2">
          +{more}
        </AppText>
      ) : null}
    </View>
  );
}
