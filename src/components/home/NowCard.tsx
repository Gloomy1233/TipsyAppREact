import React, { useMemo } from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import Animated from "react-native-reanimated";
import { Icon, type IconName } from "@/components/icons/Icon";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { AnimatedPressable, AppText, Beat } from "@/components/ui";
import { copy } from "@/copy";
import { useUnanswered } from "@/hooks/useKeys";
import type { MyNight } from "@/hooks/useMyNights";
import { useNow } from "@/hooks/useNow";
import { arrive } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import type { TipsyEvent } from "@/types/models";
import { dayAndTime } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import { RING_OPENS } from "@/utils/journey";
import { opensWhen } from "@/utils/night";

const DAY = 24 * 60 * 60_000;
const words = copy.nowCard;

export interface Now {
  event: TipsyEvent;
  icon: IconName;
  title: string;
  how: string;
  to: Href;
}

/** The one thing among my own parties that can't wait, or that comes next. Null when nothing does. */
export function mostUrgent(nights: MyNight[], unanswered: ReadonlySet<string>, now: number): Now | null {
  const found = nights.flatMap(({ event, as }): (Now & { rank: number })[] => {
    const live = deriveEventState(event, now) === "live";
    const soon = event.startsAt - now;
    const page: Href = `/event/${event.id}`;
    const { title } = event;
    const starts = dayAndTime(event.startsAt, event.timezone);
    if (as === "waiting") return [];
    if (as === "host") {
      if (live) return [{ rank: 1, event, icon: "live", title: words.yourPartyIsOn(title), how: words.yourPartyIsOnHow, to: `/event/${event.id}/live` }];
      if (event.counts.pending > 0) return [{ rank: 4, event, icon: "addPerson", title: words.wantToCome(event.counts.pending, title), how: words.wantToComeHow, to: `/event/${event.id}/requests` }];
      return soon < DAY ? [{ rank: 5, event, icon: "calendar", title: words.youHost(title), how: words.startsWhen(starts), to: page }] : [];
    }
    if (live || soon < RING_OPENS)
      return [{ rank: 2, event, icon: "place", title: live ? words.isOn(title) : words.startsSoon(title), how: hasExtra(event, "bell") ? words.onTheWay : words.onTheWayNoBell, to: page }];
    if (unanswered.has(event.id)) return [{ rank: 3, event, icon: "key", title: words.stillComing(title), how: words.stillComingHow, to: page }];
    if (soon < DAY) return [{ rank: 6, event, icon: "calendar", title: words.youreGoing(title), how: opensWhen(event, now) ? words.addressOpens(opensWhen(event, now)!) : words.startsWhen(starts), to: page }];
    return [];
  });
  return found.sort((a, b) => a.rank - b.rank || a.event.startsAt - b.event.startsAt)[0] ?? null;
}

/** On top of Home: what my own nights need from me now, in one line, and a tap leads there. */
export function NowCard({ nights }: { nights: MyNight[] }) {
  const router = useRouter();
  const { palette } = useTheme();
  const going = useMemo(() => nights.filter((n) => n.as === "guest").map((n) => n.event), [nights]);
  const unanswered = useUnanswered(going);
  const now = useNow(...nights.flatMap(({ event }) => [event.startsAt - DAY, event.startsAt - RING_OPENS, event.startsAt, event.endsAt]));
  const first = mostUrgent(nights, unanswered, now);
  if (!first) return null;
  const { event, icon, title, how, to } = first;
  return (
    <Animated.View key={`${event.id} ${title}`} entering={arrive.rise} className="px-5">
      <AnimatedPressable
        accessibilityLabel={`${title}. ${how}`}
        pressScale={0.98}
        haptic="light"
        onPress={() => router.push(to)}
        className="flex-row items-center gap-3.5 rounded-lg border-2 border-action bg-surface p-3"
      >
        <PartyPhoto seed={event.id} category={event.category} coverUrl={event.coverUrl} width={64} height={64} style={{ borderRadius: 14 }} />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-1.5">
            {icon === "live" ? <Beat color={palette.mark.coral} size={16} /> : <Icon name={icon} size={18} playOnMount />}
            <AppText variant="label">{words.rightNow}</AppText>
          </View>
          <AppText variant="subheading" numberOfLines={2}>
            {title}
          </AppText>
          <AppText variant="caption" numberOfLines={2}>
            {how}
          </AppText>
        </View>
        <Icon name="forward" size={20} />
      </AnimatedPressable>
    </Animated.View>
  );
}
