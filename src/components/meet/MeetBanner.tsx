import { useRouter } from "expo-router";
import React from "react";
import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";
import { copy } from "@/copy";
import { useMeet } from "@/hooks/useMeet";
import type { PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import { askedOf, houseOf, nameIn, otherOf, pairWith } from "@/utils/meet";
import { WINDOWS } from "@/utils/meetRoom";

/** The way to "Meet people" from live mode. It always says the next thing to do. */
export function MeetBanner({ eventId, userId }: { eventId: string; userId: string }) {
  const router = useRouter();
  const { palette } = useTheme();
  const { missing, error, loading, me, meets, street, now } = useMeet(eventId, true);
  // Not there on an older backend. An error has its place on the page itself.
  if (missing || error || loading) return null;
  const words = copy.meet.banner;
  const pair = pairWith(meets, now);
  const asked = askedOf(meets, userId, now).length;
  const playing = street?.people.length ?? 0;
  const [title, note, icon, paint]: [string, string, IconName, PaintName] = pair
    ? [words.pair(nameIn(pair, userId)), words.pairNote(pair.people[otherOf(pair, userId)]?.clue ?? null), "chats", "honey"]
    : asked && me?.in
      ? [words.asked(asked), words.askedNote, "hot", "coral"]
      : !me?.in
        ? [words.out, words.outNote(playing), "sparkle", "pistachio"]
        : me.lookingAt && me.nobody === "busy"
          ? [words.looking, words.lookingNote, "timer", "pistachio"]
          : [words.idle, words.idleNote(houseOf(street?.lights ?? 0).lit, WINDOWS), "sparkle", "pistachio"];
  const them = pair?.people[otherOf(pair, userId)];
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      pressScale={0.96}
      onPress={() => router.push(`/event/${eventId}/meet`)}
      className="min-h-[104px] flex-row items-center gap-4 overflow-hidden rounded-xl px-5 py-4"
      style={{ backgroundColor: palette.paint[paint] }}
    >
      <View className="flex-1 gap-1">
        <AppText variant="heading" className="text-on-paint">
          {title}
        </AppText>
        <AppText variant="caption" className="text-on-paint" numberOfLines={2}>
          {note}
        </AppText>
      </View>
      {them ? <Avatar uri={them.avatarUrl} name={them.name} size="lg" /> : <Icon name={icon} size={44} onPaint play={title} playOnMount />}
    </AnimatedPressable>
  );
}
