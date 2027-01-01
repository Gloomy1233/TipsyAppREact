import React, { useMemo } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import type { IconName } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Badge, Button, SectionHeading, Skeleton } from "@/components/ui";
import { useUnanswered } from "@/hooks/useKeys";
import type { MyNight, useMyNights } from "@/hooks/useMyNights";
import { eventDate } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";
import { PartyPhoto } from "./PartyPhoto";

const WIDTH = 152;
const PHOTO = 168;
/** With larger text the name needs more of the wall. */
const useTileWidth = () => WIDTH * Math.min(1.4, Math.max(1, useWindowDimensions().fontScale));
/** More than this is a list, and there is one. */
const MOST = 10;

type Tone = "live" | "success" | "warning" | "brand" | "neutral";

/** How things stand, in two words on the photo, and where it leads. */
function standing({ event, as }: MyNight, asked: boolean): { words: string; tone: Tone; icon: IconName; to: Href } {
  const live = deriveEventState(event) === "live";
  const { pending } = event.counts;
  const page: Href = `/event/${event.id}`;
  if (as === "waiting") return { words: copy.myNights.waiting, tone: "neutral", icon: "clock", to: page };
  if (asked) return { words: copy.myNights.stillComing, tone: "warning", icon: "calendar", to: page };
  if (as === "host" && pending > 0)
    return { words: copy.myNights.knocking(pending), tone: "brand", icon: "addPerson", to: `/event/${event.id}/requests` };
  if (live) return { words: copy.common.onNow, tone: "live", icon: "live", to: `/event/${event.id}/live` };
  if (as === "guest") return { words: copy.common.youreIn, tone: "success", icon: "check", to: page };
  return { words: copy.myNights.yours, tone: "brand", icon: "star", to: page };
}

function NightTile({ night, asked }: { night: MyNight; asked: boolean }) {
  const router = useRouter();
  const width = useTileWidth();
  const { event, as } = night;
  const { words, tone, icon, to } = standing(night, asked);
  const role = { host: copy.myNights.yours, guest: copy.common.youreIn, waiting: copy.myNights.waitingForTheHost }[as];
  const when = eventDate(event.startsAt, event.timezone);
  return (
    <AnimatedPressable
      accessibilityLabel={`${event.title}. ${role}. ${words}. ${when}`}
      haptic="light"
      pressScale={0.96}
      onPress={() => router.push(to)}
      style={{ width }}
      className="gap-2"
    >
      <View className="overflow-hidden rounded-lg">
        <PartyPhoto seed={event.id} category={event.category} coverUrl={event.coverUrl} width={width} height={PHOTO} />
        <View className="absolute inset-x-2 bottom-2">
          <Badge label={words} tone={tone} icon={icon} />
        </View>
      </View>
      <View>
        <AppText variant="captionMedium" className="text-ink" numberOfLines={2}>
          {event.title}
        </AppText>
        <AppText variant="micro" className="text-ink-dim" numberOfLines={1}>
          {when}
        </AppText>
      </View>
    </AnimatedPressable>
  );
}

/**
 * My own parties: where I asked, where I'm in, and at my own how many people
 * are asking. This is where a yes shows.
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
            <NightTile key={n.event.id} night={n} asked={asked.has(n.event.id)} />
          ))}
        </ScrollView>
      ) : loading ? (
        <View key="loading" accessible accessibilityLabel={copy.myNights.loadingYourNights} className="flex-row gap-3 px-5 pt-1.5">
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: WIDTH }} className="gap-2">
              <Skeleton className="w-full" style={{ height: PHOTO }} />
              <Skeleton className="h-4 w-24 rounded-sm" />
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
