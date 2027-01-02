import React from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { useCheckIn } from "@/components/journey/GuestJourney";
import { AnimatedPressable, AppText, Avatar, Button } from "@/components/ui";
import { copy } from "@/copy";
import type { useEventMembers } from "@/hooks/useEvents";
import { useGrew } from "@/hooks/useGrew";
import { arrive, leave } from "@/theme/motion";
import type { TipsyEvent } from "@/types/models";
import { shortTime } from "@/utils/datetime";

const first = (name: string) => name.split(" ")[0]!;

/** For a guest who walked in: one tap, once. Gone as soon as they have. */
export function CheckInCard({ event }: { event: TipsyEvent }) {
  const checkIn = useCheckIn(event.id);
  return (
    <Animated.View entering={arrive.rise} exiting={leave.pop} className="gap-3 rounded-lg bg-brand p-4">
      <View className="flex-row items-start gap-3">
        <Icon name="place" size={28} onPaint playOnMount />
        <View className="flex-1 gap-0.5">
          <AppText variant="subheading" className="text-on-paint">
            {copy.live.areYouHere}
          </AppText>
          <AppText variant="caption" className="text-on-paint">
            {copy.live.whatCheckInDoes(first(event.host.displayName))}
          </AppText>
        </View>
      </View>
      <Button title={copy.live.checkIn} icon="check" fullWidth haptic="success" loading={checkIn.busy} onPress={() => checkIn.run()} />
    </Animated.View>
  );
}

/** For the host: who came in last, and how many are still on the way. */
export function Arrivals({ event, guests, onShow }: { event: TipsyEvent; guests: ReturnType<typeof useEventMembers>; onShow: () => void }) {
  const cameIn = useGrew(guests.loading ? undefined : guests.members.filter((m) => m.checkedInAt).length);
  if (guests.loading || guests.error) return null;
  const list = guests.members.filter((m) => m.role === "guest");
  const here = list.filter((m) => m.checkedInAt).sort((a, b) => b.checkedInAt! - a.checkedInAt!);
  const last = here[0];
  const title = here.length === 0 ? copy.live.nobodyHereYet : copy.live.haveArrived(here.length, Math.max(list.length, event.counts.approved - 1));
  const note = last ? copy.live.lastIn(first(last.user.displayName), shortTime(last.checkedInAt!)) : copy.live.youSeeThemHere;
  return (
    <AnimatedPressable
      accessibilityLabel={`${title}. ${note}`}
      accessibilityHint={copy.live.showsEveryone}
      pressScale={0.98}
      onPress={onShow}
      className="flex-row items-center gap-3 rounded-lg border border-edge bg-surface p-3.5"
    >
      {here.length > 0 ? (
        <View className="flex-row">
          {here.slice(0, 3).map((m, i) => (
            <Animated.View key={m.id} entering={cameIn ? arrive.pop : undefined} className="rounded-full border-2 border-surface" style={i > 0 && { marginLeft: -14 }}>
              <Avatar uri={m.user.avatarUrl} name={m.user.displayName} size="sm" />
            </Animated.View>
          ))}
        </View>
      ) : (
        <Icon name="people" size={26} />
      )}
      <View className="flex-1">
        <AppText variant="bodySemibold">{title}</AppText>
        <AppText variant="caption">{note}</AppText>
      </View>
      <Icon name="forward" size={18} />
    </AnimatedPressable>
  );
}
