import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Trait } from "@/components/ui";
import { interestIcon } from "@/constants/events";
import type { UserProfile } from "@/types/models";
import { compactNumber } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";

/**
 * The top of a profile: their photo, or a tinted wall. Buttons lie on it. The
 * photo starts under the status bar, whose clock couldn't be read on every photo.
 */
export function ProfileCover({ url, children }: { url: string | null | undefined; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const photo = safeMediaUrl(url);
  return (
    <View className="overflow-hidden rounded-b-xl bg-brand-soft" style={{ height: 150 + insets.top, paddingTop: insets.top }}>
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ width: "100%", height: 150 }}
          contentFit="cover"
          accessible={false}
        />
      ) : null}
      <View
        className="absolute inset-x-4 flex-row items-center justify-between"
        style={{ top: insets.top + 6 }}
      >
        {children}
      </View>
    </View>
  );
}

/** Numbers side by side, read out one by one. */
export function StatRow({ stats }: { stats: { label: string; value: number | string }[] }) {
  return (
    <View className="mt-5 flex-row border-y border-line py-3.5">
      {stats.map((s) => (
        <View key={s.label} accessible className="flex-1">
          <AppText variant="heading" accessibilityRole="text">
            {typeof s.value === "number" ? compactNumber(s.value) : s.value}
          </AppText>
          <AppText variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.4}>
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
        <View className="mt-3 flex-row flex-wrap gap-x-4 gap-y-2">
          {instagram ? <Trait icon="at" label={instagram} /> : null}
          {tiktok ? <Trait icon="play" label={`TikTok ${tiktok}`} /> : null}
          {spotify ? <Trait icon="music" label="Spotify" /> : null}
        </View>
      ) : null}
      {profile.interests.length > 0 ? (
        <View className="mt-6 gap-3">
          <AppText variant="heading">Into</AppText>
          <View className="flex-row flex-wrap gap-x-4 gap-y-2.5">
            {profile.interests.map((i) => (
              <Trait key={i} icon={interestIcon(i)} label={i} />
            ))}
          </View>
        </View>
      ) : null}
    </>
  );
}
