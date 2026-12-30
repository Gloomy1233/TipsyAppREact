import React, { useMemo } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Door, type DoorState } from "@/components/door/Door";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Button, CountBadge, SectionHeading, Skeleton } from "@/components/ui";
import { categoryMeta } from "@/constants/events";
import { useUnanswered } from "@/hooks/useKeys";
import type { MyNight, useMyNights } from "@/hooks/useMyNights";
import { eventDate } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

const WIDTH = 112;
/** With larger text the name needs more of the wall. */
const useDoorWidth = () => WIDTH * Math.min(1.5, Math.max(1, useWindowDimensions().fontScale));
/** More than this is a list, and there is one. */
const MOST = 10;

/** How my door stands, what to say about it, and where it leads. */
function standing({ event, as }: MyNight, asked: boolean): { door: DoorState; words: string; to: Href; loud: boolean } {
  const live = deriveEventState(event) === "live";
  const { pending } = event.counts;
  const when = eventDate(event.startsAt, event.timezone);
  const page: Href = `/event/${event.id}`;
  if (as === "waiting") return { door: "ajar", words: copy.common.youKnocked, to: page, loud: false };
  if (asked) return { door: "ajar", words: copy.myNights.stillComing, to: page, loud: true };
  if (as === "host" && pending > 0)
    return { door: live ? "open" : "closed", words: copy.myNights.knocking(pending), to: `/event/${event.id}/requests`, loud: true };
  if (live) return { door: "open", words: copy.common.onNow, to: `/event/${event.id}/live`, loud: true };
  return { door: as === "guest" ? "open" : "closed", words: when, to: page, loud: false };
}

function NightDoor({ night, asked }: { night: MyNight; asked: boolean }) {
  const router = useRouter();
  const width = useDoorWidth();
  const { event, as } = night;
  const { icon, paint } = categoryMeta(event.category);
  const { door, words, to, loud } = standing(night, asked);
  const role = { host: copy.myNights.yours, guest: copy.common.youreIn, waiting: copy.myNights.waitingForTheHost }[as];
  return (
    <AnimatedPressable
      accessibilityLabel={`${event.title}. ${role}. ${words}`}
      haptic="light"
      pressScale={0.95}
      onPress={() => router.push(to)}
      style={{ width }}
      className="gap-1"
    >
      <View style={{ width: 72 }}>
        <Door
          size={64}
          paint={paint}
          state={door}
          knock={as === "host" ? event.counts.pending : undefined}
          sign={<Icon name={icon} size={26} onPaint />}
        />
        {as === "host" ? (
          <CountBadge count={event.counts.pending} className="absolute -right-0.5 -top-1.5 border-2 border-app" />
        ) : null}
      </View>
      <AppText variant="captionMedium" className="text-ink" numberOfLines={2}>
        {event.title}
      </AppText>
      <AppText variant="micro" className={loud ? "font-sans-semibold text-action" : "text-ink-dim"} numberOfLines={2}>
        {words}
      </AppText>
    </AnimatedPressable>
  );
}

/**
 * My own parties, as the doors they are: ajar where I knocked, open where I'm
 * in, and at my own the number of people outside. This is where a yes shows.
 */
export function MyNights({ nights, hasAsked, loading, error, retry }: ReturnType<typeof useMyNights>) {
  const router = useRouter();
  const going = useMemo(() => nights.filter((n) => n.as === "guest").map((n) => n.event), [nights]);
  const asked = useUnanswered(going);
  /** The first ones, and any that wait for my answer: those close, so they never fall off the wall. */
  const wall = useMemo(() => {
    const first = new Set(nights.filter((n) => !asked.has(n.event.id)).slice(0, Math.max(0, MOST - asked.size)));
    return nights.filter((n) => asked.has(n.event.id) || first.has(n));
  }, [nights, asked]);
  if (nights.length === 0 && !loading && !error && !hasAsked) return null;
  return (
    <View className="gap-3">
      <SectionHeading
        title={copy.myNights.yourNights}
        className="px-5"
        action={nights.length > MOST ? copy.myNights.seeAll : hasAsked ? copy.myNights.requests : undefined}
        onAction={() => router.push(nights.length > MOST ? "/(tabs)/profile" : "/requests")}
      />
      {nights.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3 px-5 pt-1.5">
          {wall.map((n) => (
            <NightDoor key={n.event.id} night={n} asked={asked.has(n.event.id)} />
          ))}
        </ScrollView>
      ) : loading ? (
        <View key="loading" accessible accessibilityLabel={copy.myNights.loadingYourNights} className="flex-row gap-3 px-5 pt-1.5">
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: WIDTH }} className="gap-2">
              <Skeleton style={{ width: 64, height: 96, borderTopLeftRadius: 32, borderTopRightRadius: 32 }} />
              <Skeleton className="mt-3 h-4 w-24 rounded-sm" />
              <Skeleton className="h-3 w-16 rounded-sm" />
            </View>
          ))}
        </View>
      ) : error ? (
        <View className="flex-row items-center gap-3 px-5">
          <AppText variant="caption" className="flex-1">
            {copy.myNights.yourOwnPartiesDidnt}
          </AppText>
          <Button title={copy.common.tryAgain} size="sm" variant="secondary" onPress={retry} />
        </View>
      ) : (
        <View className="gap-3 px-5">
          <AppText variant="caption">{copy.myNights.nothingPlannedKnockOn}</AppText>
          <Button title={copy.namedKeys.gotACode} icon="key" variant="secondary" size="sm" className="self-start" onPress={() => router.push("/invite")} />
        </View>
      )}
    </View>
  );
}
