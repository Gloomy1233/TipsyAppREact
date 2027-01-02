import React, { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { Icon, type IconName } from "@/components/icons/Icon";
import { ReportSheet } from "@/components/social/ReportSheet";
import { AnimatedPressable, AppText, Avatar, Button, Card, Dialog, IconButton, Menu } from "@/components/ui";
import { FieldNote } from "@/components/ui/FieldNote";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useMeetMove } from "@/hooks/useMeet";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useBlock } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { arrive } from "@/theme/motion";
import type { PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import type { MyMeeting } from "@/types/models";
import { nameIn, otherOf } from "@/utils/meet";
import type { Meet } from "@/utils/meetRoom";

/** What the phones show each other. Six that nobody mixes up, also without color. */
const PICTURES: { icon: IconName; paint: PaintName }[] = [
  { icon: "sun", paint: "honey" },
  { icon: "moon", paint: "lilac" },
  { icon: "flower", paint: "rose" },
  { icon: "guitar", paint: "coral" },
  { icon: "cake", paint: "pistachio" },
  { icon: "boat", paint: "pool" },
];

function Picture({ n, size }: { n: number; size: number }) {
  const { palette } = useTheme();
  const { icon, paint } = PICTURES[n] ?? PICTURES[0]!;
  return (
    <View className="items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: palette.paint[paint] }}>
      <Icon name={icon} size={size * 0.56} onPaint />
    </View>
  );
}

/** Nobody yet: one button, or why there is nobody. */
export function FindSomebody({ eventId, me, alone, again }: { eventId: string; me: MyMeeting; /** Nobody else is in. */ alone: boolean; /** I've met somebody tonight. */ again: boolean }) {
  const words = copy.meet.pair;
  const move = useMeetMove(eventId);
  const waits = me.lookingAt !== null && me.nobody === "busy";
  const none = me.lookingAt !== null && me.nobody === "none";
  const [title, note] = waits
    ? [words.busy, words.busyNote]
    : none
      ? alone
        ? [words.first, words.firstNote]
        : [words.nobody, words.nobodyNote]
      : [words.ready, words.readyNote];
  return (
    <Card className="items-center gap-4 px-5 py-7">
      <Icon name={waits ? "timer" : none ? "star" : "sparkle"} size={44} play={title} />
      <View className="gap-1.5" accessibilityLiveRegion="polite">
        <AppText variant="heading" className="text-center">
          {title}
        </AppText>
        <AppText className="text-center text-ink-dim">{note}</AppText>
      </View>
      {waits ? (
        <Button title={words.stop} variant="secondary" loading={move.busy} onPress={() => move.run({ do: "stop" })} />
      ) : (
        <Button title={none ? copy.common.tryAgain : again ? words.next : words.find} size="lg" fullWidth loading={move.busy} onPress={() => move.run({ do: "find" })} />
      )}
    </Card>
  );
}

/** "Go and talk to Zoe": who, how to find them, what to do, and the two pictures that say it happened. */
export function Meeting({ eventId, userId, hostId, meet }: { eventId: string; userId: string; /** Null when I'm the host. */ hostId: string | null; meet: Meet }) {
  const words = copy.meet.pair;
  const { palette } = useTheme();
  const themId = otherOf(meet, userId);
  const them = meet.people[themId];
  const name = nameIn(meet, userId);
  const deck = copy.meet.decks.pair;
  const iTapped = !!meet.answers[userId];
  const theyTapped = !!meet.answers[themId];
  const tap = useMeetMove(eventId, true);
  const skip = useMeetMove(eventId);
  return (
    <Animated.View key={meet.id} entering={arrive.rise}>
      <Card className="gap-5 p-5">
        <View className="flex-row items-center gap-4">
          <Avatar uri={them?.avatarUrl} name={them?.name ?? name} size="xl" />
          <View className="flex-1 gap-0.5">
            <AppText variant="caption">{words.goTo}</AppText>
            <AppText variant="title" numberOfLines={3}>
              {them?.name ?? name}
            </AppText>
          </View>
          <PersonMenu eventId={eventId} userId={userId} themId={themId} name={name} hostId={hostId} meetId={meet.id} />
        </View>
        <View className="flex-row items-start gap-3">
          <Icon name="search" size={22} />
          <AppText className="flex-1">{them?.clue ? `${words.lookFor}: ${them.clue}` : words.noClue}</AppText>
        </View>
        <View className="gap-1.5 rounded-lg p-4" style={{ backgroundColor: palette.paint.honey }}>
          <AppText variant="captionMedium" className="text-on-paint">
            {words.together}
          </AppText>
          <AppText variant="subheading" className="text-on-paint">
            {deck[meet.card % deck.length]!}
          </AppText>
        </View>

        {iTapped ? (
          <AppText variant="bodySemibold" className="text-center" accessibilityLiveRegion="polite">
            {words.iTapped(name)}
          </AppText>
        ) : (
          <View className="gap-3">
            <AppText variant="bodySemibold">{words.tap(name)}</AppText>
            <View className="flex-row flex-wrap justify-between gap-y-3">
              {PICTURES.map((_, n) => (
                <AnimatedPressable
                  key={n}
                  accessibilityLabel={words.picture(words.pictures[n]!)}
                  haptic="light"
                  pressScale={0.85}
                  disabled={tap.busy}
                  onPress={() => tap.run({ do: "picture", meetId: meet.id, picture: n })}
                >
                  <Picture n={n} size={46} />
                </AnimatedPressable>
              ))}
            </View>
            <FieldNote error={tap.error ?? undefined} />
          </View>
        )}
        <View className="flex-row items-center gap-4 rounded-lg bg-sunken p-4" accessible accessibilityLabel={`${words.yours(name)}. ${words.picture(words.pictures[meet.pictures[userId] ?? 0]!)}`}>
          <Picture n={meet.pictures[userId] ?? 0} size={72} />
          <AppText variant="bodySemibold" className="flex-1">
            {theyTapped ? words.theyTapped(name) : words.yours(name)}
          </AppText>
          {theyTapped ? <Icon name="check" size={26} playOnMount /> : null}
        </View>

        <View className="items-center gap-0.5">
          <Button title={words.notNow} variant="ghost" loading={skip.busy} onPress={() => skip.run({ do: "skip", meetId: meet.id })} />
          <AppText variant="caption">{words.notNowNote}</AppText>
        </View>
      </Card>
    </Animated.View>
  );
}

/** Help within reach: the host, a report, and never again. */
function PersonMenu({ eventId, userId, themId, name, hostId, meetId }: { eventId: string; userId: string; themId: string; name: string; hostId: string | null; meetId: string }) {
  const words = copy.meet.pair;
  const [open, setOpen] = useState<"menu" | "report" | "block" | null>(null);
  const close = () => setOpen(null);
  const chat = useOpenDm();
  const blocking = useBlock();
  const block = useAction(
    async () => {
      await blocking.mutateAsync({ id: themId, block: true });
      await getApi().meet(eventId, userId, { do: "skip", meetId });
      close();
    },
    { title: copy.meet.failed },
  );
  return (
    <>
      <IconButton icon="more" look="plain" label={words.more} onPress={() => setOpen("menu")} />
      <Menu
        visible={open === "menu"}
        onClose={close}
        label={name}
        items={[
          hostId !== null && hostId !== themId && { icon: "home", title: words.host, onPress: () => chat.run(hostId) },
          { icon: "flag", title: words.report, onPress: () => setOpen("report") },
          { icon: "remove", title: words.block, danger: true, onPress: () => setOpen("block") },
        ]}
      />
      <ReportSheet target="user" id={themId} visible={open === "report"} onClose={close} />
      <Dialog
        visible={open === "block"}
        onClose={close}
        danger
        icon="remove"
        title={words.blockAsk(name)}
        message={words.blockNote}
        confirmTitle={words.block}
        closeTitle={words.keep}
        loading={block.busy}
        onConfirm={() => block.run()}
      />
    </>
  );
}
