import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";
import { AppText, Avatar, Button, Card, LoadError, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import type { useRings } from "@/hooks/useDoor";
import { useKnockPlayer } from "@/hooks/useKnock";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { duration } from "@/theme/motion";
import type { EventMember, Ring } from "@/types/models";
import { fromNow, shortTime } from "@/utils/datetime";
import { knockKnock } from "@/utils/haptics";
import { beatsOf, cleanKnock } from "@/utils/knock";
import { KnockButton } from "./KnockButton";
import { Nudge } from "./Nudge";

/** A ring this old doesn't knock in the hand any more when the screen opens. */
const FRESH = 90_000;
const first = (name: string) => name.split(" ")[0]!;

function RingCard({ ring, member, onNotThem }: { ring: Ring; member: EventMember; onNotThem: () => void }) {
  const eventId = member.eventId;
  const userId = useMyUserId();
  const toast = useToast();
  const player = useKnockPlayer();
  const name = member.user.displayName;
  const mine = ring.status === "taken";

  // Twice, like at a real door. Someone without a knock of their own gets the plain one.
  const { play } = player;
  const felt = useRef(0);
  useEffect(() => {
    if (mine || felt.current === ring.at || Date.now() - ring.at > FRESH) return;
    felt.current = ring.at;
    const knock = ring.knock && cleanKnock(ring.knock);
    const once = () => (knock ? play(knock) : knockKnock());
    once();
    const again = setTimeout(once, (knock ? beatsOf(knock).at(-1)! : 200) + 900);
    return () => clearTimeout(again);
  }, [mine, ring.at, ring.knock, play]);

  const take = useAction(() => getApi().takeRing(eventId, ring.userId, userId!), { title: copy.atTheDoor.someoneWasFaster });
  const letIn = useAction(
    async () => {
      await getApi().letIn(eventId, ring.userId);
      toast.show("success", copy.atTheDoor.isInside(first(name)));
    },
    { title: copy.atTheDoor.thatDidntWork },
  );
  const notThem = useAction(
    async () => {
      await getApi().notThem(eventId, ring.userId, userId!);
      onNotThem();
      toast.show("info", copy.atTheDoor.theHostKnows, copy.atTheDoor.nobodyWasCheckedIn);
    },
    { title: copy.atTheDoor.thatDidntWork },
  );

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-center gap-3" accessible accessibilityLiveRegion="assertive">
        <Nudge push={player.push}>
          <Avatar uri={member.user.avatarUrl} name={name} size="lg" />
        </Nudge>
        <View className="flex-1">
          <AppText variant="heading">{mine ? copy.atTheDoor.isItThem(first(name)) : copy.atTheDoor.isDownstairs(first(name))}</AppText>
          <AppText variant="caption">
            {[ring.plusOnes > 0 ? copy.atTheDoor.withFriends(ring.plusOnes) : null, fromNow(ring.at), ring.count > 1 ? copy.atTheDoor.times(ring.count) : null]
              .filter(Boolean)
              .join(", ")}
          </AppText>
        </View>
      </View>
      {!mine && ring.knock ? <KnockButton knock={ring.knock} name={first(name)} player={player} /> : null}
      {mine ? (
        <View className="flex-row flex-wrap gap-2">
          <Button title={copy.atTheDoor.itsThem} variant="success" icon="doorOpen" className="grow" loading={letIn.busy} disabled={notThem.busy} onPress={() => letIn.run()} />
          <Button title={copy.atTheDoor.itsNotThem} variant="secondary" className="grow" loading={notThem.busy} disabled={letIn.busy} onPress={() => notThem.run()} />
        </View>
      ) : (
        <Button title={copy.atTheDoor.illGetIt} variant="live" size="lg" fullWidth loading={take.busy} onPress={() => take.run()} />
      )}
    </Card>
  );
}

/** Everyone downstairs who still needs somebody, longest waiting first. */
export function RingCards({ eventId, members, door }: { eventId: string; members: EventMember[]; door: ReturnType<typeof useRings> }) {
  const userId = useMyUserId();
  const [strangers, setStrangers] = useState<string[]>([]);
  const nameOf = (id: string) => first(members.find((m) => m.userId === id)?.user.displayName ?? copy.atTheDoor.someone);
  const open = door.rings.filter(
    (r) =>
      r.status === "waiting" ||
      (r.status === "taken" && r.takenBy === userId && !strangers.includes(`${r.userId} ${r.at}`) && !door.alerts.some((a) => a.userId === r.userId && a.at > r.at)),
  );
  const onTheWay = door.rings.filter(
    (r) => r.status === "taken" && r.takenBy && r.takenBy !== userId && !door.alerts.some((a) => a.userId === r.userId && a.at > r.at),
  );
  if (door.error) return <LoadError error={door.error} onRetry={door.retry} />;
  return (
    <View className="gap-3">
      {open.map((ring) => (
        <Animated.View key={`${ring.userId} ${ring.at}`} entering={FadeInDown.duration(duration.room)} exiting={FadeOut.duration(duration.quick)} layout={LinearTransition.duration(duration.room)}>
          <RingCard
            ring={ring}
            member={members.find((m) => m.userId === ring.userId) ?? unnamed(eventId, ring)}
            onNotThem={() => setStrangers((all) => [...all, `${ring.userId} ${ring.at}`])}
          />
        </Animated.View>
      ))}
      {onTheWay.map((r) => (
        <AppText key={r.userId} variant="caption">
          {copy.atTheDoor.gotIt(nameOf(r.takenBy!), nameOf(r.userId))}
        </AppText>
      ))}
      {door.alerts.map((a) => (
        <AppText key={`${a.userId} ${a.at}`} variant="captionMedium" className="text-warning">
          {copy.atTheDoor.wasNotThem(nameOf(a.by), nameOf(a.userId), shortTime(a.at))}
        </AppText>
      ))}
    </View>
  );
}

/** The guest list hasn't loaded, or they just left it: the ring still has to be answered. */
const unnamed = (eventId: string, ring: Ring): EventMember => ({
  id: `${eventId}_${ring.userId}`,
  eventId,
  userId: ring.userId,
  role: "guest",
  user: { displayName: copy.atTheDoor.aGuest, handle: "", avatarUrl: null },
  plusOnes: ring.plusOnes,
  checkedInAt: null,
  joinedAt: ring.at,
  job: null,
});
