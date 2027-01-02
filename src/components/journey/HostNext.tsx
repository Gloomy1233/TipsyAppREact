import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AppText, Button } from "@/components/ui";
import { copy } from "@/copy";
import type { EventDerivedState, TipsyEvent } from "@/types/models";
import { dayAndTime } from "@/utils/datetime";
import { hasExtra } from "@/utils/extras";

const words = copy.hostNext;

/** For the host: the one thing this party needs from them now, or that it needs nothing. */
export function HostNext({ event, state, arrived }: { event: TipsyEvent; state: EventDerivedState; /** Guests who are checked in. */ arrived: number }) {
  const router = useRouter();
  const guests = Math.max(0, event.counts.approved - 1);
  const { pending } = event.counts;
  const bell = hasExtra(event, "bell");
  const to = (page: string) => () => router.push(`/event/${event.id}/${page}`);

  const next = (): { icon: IconName; title: string; how: string; action?: [title: string, icon: IconName, go: () => void] } | null => {
    if (state === "ended" || state === "cancelled") return null;
    if (state === "live")
      return { icon: "live", title: words.itsOn, how: bell ? words.itsOnHow(arrived, guests) : words.itsOnNoBell(arrived, guests) };
    if (pending > 0) return { icon: "addPerson", title: words.wantToCome(pending), how: words.wantToComeHow, action: [copy.party.answer(pending), "people", to("requests")] };
    if (guests === 0 && event.visibility === "inviteOnly")
      return { icon: "mail", title: words.nobodyCanFindIt, how: words.nobodyCanFindItHow, action: [copy.namedKeys.invite, "send", to("invites")] };
    if (guests === 0) return { icon: "show", title: words.itsOut, how: words.itsOutHow, action: [copy.namedKeys.invite, "send", to("invites")] };
    return { icon: "check", title: words.areComing(guests), how: bell ? words.onTheNight(dayAndTime(event.startsAt, event.timezone)) : words.onTheNightNoBell(dayAndTime(event.startsAt, event.timezone)) };
  };
  const now = next();
  if (!now) return null;
  return (
    <View className="gap-3.5 rounded-lg border border-edge bg-surface p-4">
      <View className="flex-row items-start gap-3.5">
        <Icon name={now.icon} size={28} playOnMount />
        <View className="flex-1 gap-1" accessibilityLiveRegion="polite">
          <AppText variant="label">{words.whatNow}</AppText>
          <AppText variant="subheading">{now.title}</AppText>
          <AppText variant="caption">{now.how}</AppText>
        </View>
      </View>
      {now.action ? <Button title={now.action[0]} icon={now.action[1]} variant="secondary" fullWidth onPress={now.action[2]} /> : null}
    </View>
  );
}
