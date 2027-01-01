import React from "react";
import { Linking, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useFrame } from "@/hooks/useFrame";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { Icon } from "@/components/icons/Icon";
import { AppText, Avatar, Button, paintOf, Trait, WallFade } from "@/components/ui";
import { interestArt, interestIcon } from "@/constants/events";
import { useAction } from "@/hooks/useAction";
import { arrive } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import type { UserProfile } from "@/types/models";
import { compactNumber } from "@/utils/format";
import { cookie } from "@/utils/shapes";
import { socialPlaces } from "@/utils/socialLinks";
import { copy } from "@/copy";

/** The shape their face stands on. */
const SEAL = 152;
/** From here on a name needs more than two lines at full size. */
const LONG_NAME = 24;

/**
 * The top of a profile: their photo from edge to edge, or a poster for what
 * they're into, melting into the page where they stand. Buttons lie on it.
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
  const { width } = useFrame();
  const { palette } = useTheme();
  const long = profile.displayName.length > LONG_NAME;
  // Covers are three by two, like the photo of a party.
  const height = Math.round(Math.min(width / 1.5, 340)) + insets.top * 0.5;
  return (
    <View>
      <View style={{ height }}>
        <PartyPhoto category={interestArt(profile.interests)} seed={profile.id} coverUrl={profile.coverUrl} width={width} height={height} />
        {/* A little past the photo, or its last line stays visible. */}
        <WallFade color={palette.app} style={{ top: undefined, bottom: -2, height: 132 }} />
        <WallFade color={palette.app} side="top" strength={0.88} style={{ bottom: undefined, height: insets.top + 26 }} />
      </View>
      <View className="items-center px-5" style={{ marginTop: -SEAL * 0.72 }}>
        <Animated.View entering={arrive.pop} className="items-center justify-center" style={{ width: SEAL, height: SEAL }}>
          <Svg width={SEAL} height={SEAL} viewBox="0 0 100 100" style={{ position: "absolute" }}>
            <Path d={cookie(50, 50, 50, 9, 0.14)} fill={palette.paint[paintOf(profile.displayName)]} />
          </Svg>
          <View className="rounded-full border-4 border-app bg-app">
            <Avatar uri={profile.avatarUrl} name={profile.displayName} size="hero" verified={profile.isVerified} />
          </View>
        </Animated.View>
        <AppText variant={long ? "title" : "hero"} className="mt-1 text-center">
          {/* A name of two parts breaks at its hyphen, not in the middle of a word. */}
          {long ? profile.displayName.replace(/-/g, "-\u200B") : profile.displayName}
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

export interface Stat {
  label: string;
  value: number;
  /** Out of five stars. */
  rating?: boolean;
}

/** Stays behind the clock while a profile scrolls, so that words never run into it. */
export function ClockFade() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  return <WallFade color={palette.app} side="top" style={{ bottom: undefined, height: insets.top + 12 }} />;
}

/** A few numbers to be proud of, each on its own paint, read out one by one. */
export function StatRow({ stats }: { stats: Stat[] }) {
  const { posters, look } = useTheme().palette;
  return (
    <View className="flex-row gap-2.5">
      {stats.map((s, i) => {
        const c = posters[i % posters.length]!;
        // In neon the wall is dark and the number is the sign.
        const sign = look === "neon" ? c.big : c.on;
        return (
          <View
            key={s.label}
            accessible
            accessibilityLabel={`${s.label}: ${s.rating ? copy.common.rating(s.value.toFixed(1)) : s.value}`}
            className="flex-1 items-center rounded-xl px-1.5 pb-3.5 pt-3"
            style={{ backgroundColor: c.wall }}
          >
            <View className="flex-row items-center gap-1">
              <AppText variant="title" style={{ color: sign }}>
                {s.rating ? s.value.toFixed(1) : compactNumber(s.value)}
              </AppText>
              {s.rating ? <Icon name="star" size={20} active color={sign} paint={null} /> : null}
            </View>
            <AppText variant="captionMedium" className="text-center" style={{ color: c.on }}>
              {s.label}
            </AppText>
          </View>
        );
      })}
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
