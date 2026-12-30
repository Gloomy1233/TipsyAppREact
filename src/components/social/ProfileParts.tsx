import React from "react";
import { Linking, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Avatar, Button, Trait, WallFade } from "@/components/ui";
import { interestIcon } from "@/constants/events";
import { useAction } from "@/hooks/useAction";
import { useTheme } from "@/theme/ThemeProvider";
import type { UserProfile } from "@/types/models";
import { cn } from "@/utils/cn";
import { compactNumber } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { socialPlaces } from "@/utils/socialLinks";
import { copy } from "@/copy";

const FACE = 100;

/**
 * The top of a profile: their photo from edge to edge, melting into the page
 * where they stand. Buttons lie on it.
 */
export function ProfileCover({
  profile,
  note,
  children,
}: {
  profile: UserProfile;
  /** What they are to you, or what they are known for. */
  note?: string | null;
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
        <AppText variant="title" className="mt-2 text-center" accessibilityRole="header">
          {profile.displayName}
        </AppText>
        <AppText variant="caption" className="mt-0.5 text-center">
          @{profile.handle}
          {profile.age ? `, ${profile.age}` : ""}
        </AppText>
        {note ? (
          <AppText variant="captionMedium" className="mt-0.5 text-center text-ink">
            {note}
          </AppText>
        ) : null}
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

/** A few numbers in the middle of the page, read out one by one. */
export function StatRow({ stats }: { stats: { label: string; value: number | string }[] }) {
  return (
    <View className="flex-row rounded-lg border border-line bg-surface py-3.5">
      {stats.map((s, i) => (
        <View
          key={s.label}
          accessible
          accessibilityLabel={`${s.label}: ${s.value}`}
          className={cn("flex-1 items-center px-1", i > 0 && "border-l border-line")}
        >
          <AppText variant="heading">
            {typeof s.value === "number" ? compactNumber(s.value) : s.value}
          </AppText>
          <AppText variant="caption" className="text-center">
            {s.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** What someone is into, and where else to find them. */
export function Traits({ profile }: { profile: UserProfile }) {
  const open = useAction((url: string) => Linking.openURL(url), { title: copy.common.couldntOpenThat });
  const places = socialPlaces(profile.socialLinks);
  return (
    <>
      {places.length > 0 ? (
        <View className="flex-row flex-wrap justify-center gap-2">
          {places.map((p) => (
            <Button
              key={p.key}
              title={p.label}
              icon={p.icon}
              size="sm"
              variant="secondary"
              accessibilityRole="link"
              accessibilityLabel={p.label === p.where ? p.where : copy.profileParts.on(p.label, p.where)}
              onPress={() => open.run(p.url)}
            />
          ))}
        </View>
      ) : null}
      {profile.interests.length > 0 ? (
        <View className="items-center gap-3">
          <AppText variant="heading">{copy.profileParts.into}</AppText>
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
