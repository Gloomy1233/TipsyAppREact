import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Avatar, Trait, WallFade } from "@/components/ui";
import { interestIcon } from "@/constants/events";
import { useTheme } from "@/theme/ThemeProvider";
import type { UserProfile } from "@/types/models";
import { cn } from "@/utils/cn";
import { compactNumber } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";

const FACE = 100;

/**
 * The top of a profile: their photo from edge to edge, melting into the page
 * where they stand. Buttons lie on it.
 */
export function ProfileCover({
  profile,
  badge,
  children,
}: {
  profile: UserProfile;
  /** What they are here: host, top host. */
  badge?: React.ReactNode;
  /** One button for each corner. */
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { palette } = useTheme();
  const photo = safeMediaUrl(profile.coverUrl);
  // Covers are three by two, like the photo of a party.
  const height = Math.round(Math.min(width / 1.5, 340)) + insets.top * 0.5;
  return (
    <View>
      <View className="bg-brand-soft" style={{ height }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: "100%", height }} contentFit="cover" transition={200} accessible={false} />
        ) : null}
        <WallFade color={palette.app} style={{ top: undefined, height: 130 }} />
        <WallFade color={palette.app} side="top" strength={0.88} style={{ bottom: undefined, height: insets.top + 26 }} />
      </View>
      <View className="items-center px-5" style={{ marginTop: -FACE * 0.72 }}>
        <View className="rounded-full border-4 border-app bg-app">
          <Avatar uri={profile.avatarUrl} name={profile.displayName} size="hero" verified={profile.isVerified} />
        </View>
        <AppText variant="title" className="mt-2 text-center">
          {profile.displayName}
        </AppText>
        <View className="mt-0.5 flex-row flex-wrap items-center justify-center gap-2">
          <AppText variant="caption">
            @{profile.handle}
            {profile.age ? `, ${profile.age}` : ""}
          </AppText>
          {badge}
        </View>
        {profile.bio ? <AppText className="mt-3 max-w-[340px] text-center">{profile.bio}</AppText> : null}
      </View>
      <View
        className="absolute inset-x-4 flex-row items-center justify-between"
        style={{ top: insets.top + 6 }}
      >
        {children}
      </View>
    </View>
  );
}

/** Four numbers in the middle of the page, read out one by one. */
export function StatRow({ stats }: { stats: { label: string; value: number | string }[] }) {
  return (
    <View className="mt-5 flex-row rounded-lg border border-line bg-surface py-3.5">
      {stats.map((s, i) => (
        <View key={s.label} accessible className={cn("flex-1 items-center px-1", i > 0 && "border-l border-line")}>
          <AppText variant="heading" accessibilityRole="text">
            {typeof s.value === "number" ? compactNumber(s.value) : s.value}
          </AppText>
          <AppText variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {s.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** What someone is into, and where else they are. Nothing here can be tapped, so nothing looks like it. */
export function Traits({ profile }: { profile: UserProfile }) {
  const { instagram, tiktok, spotify } = profile.socialLinks;
  return (
    <>
      {instagram || tiktok || spotify ? (
        <View className="mt-3 flex-row flex-wrap justify-center gap-x-4 gap-y-2">
          {instagram ? <Trait icon="at" label={instagram} /> : null}
          {tiktok ? <Trait icon="play" label={`TikTok ${tiktok}`} /> : null}
          {spotify ? <Trait icon="music" label="Spotify" /> : null}
        </View>
      ) : null}
      {profile.interests.length > 0 ? (
        <View className="mt-6 items-center gap-3">
          <AppText variant="heading">Into</AppText>
          <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-2.5">
            {profile.interests.map((i) => (
              <Trait key={i} icon={interestIcon(i)} label={i} />
            ))}
          </View>
        </View>
      ) : null}
    </>
  );
}
