import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState, type RefObject } from "react";
import { ScrollView, View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import { useCheckIn } from "@/components/journey/GuestJourney";
import { Asked } from "@/components/meet/Asked";
import { Duels } from "@/components/meet/Duels";
import { Happened } from "@/components/meet/Happened";
import { House } from "@/components/meet/House";
import { JoinMeet } from "@/components/meet/JoinMeet";
import { FindSomebody, Meeting } from "@/components/meet/Meeting";
import { Board, PeopleMet } from "@/components/meet/PeopleMet";
import { Squares } from "@/components/meet/Squares";
import { AppText, Button, Dialog, EmptyState, Header, LoadError, NotAvailable, SegmentedControl, Sheet, Skeleton } from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { copy } from "@/copy";
import { useEvent, useMyMembership } from "@/hooks/useEvents";
import { useJustDone, useMeet, useMeetMove } from "@/hooks/useMeet";
import { useNow } from "@/hooks/useNow";
import { useMyUserId } from "@/store/authStore";
import { ForceTheme, useNightTheme } from "@/theme/ThemeProvider";
import type { MyMeeting, TipsyEvent } from "@/types/models";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import { askedOf, duelOf, pairWith } from "@/utils/meet";
import { emptyRoom, streetOf, type MeetKind } from "@/utils/meetRoom";

const EMPTY = streetOf(emptyRoom());

/** Dark like live mode, unless somebody has asked for day. */
export default function MeetScreen() {
  const name = useNightTheme();
  return (
    <ForceTheme name={name}>
      <ClockBar style={name === "dark" ? "light" : "dark"} />
      <MeetPeople />
    </ForceTheme>
  );
}

function MeetPeople() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const isHost = isEventHost(event, userId);
  const inside = (!!membership || isHost) && !!event && deriveEventState(event, now) === "live";
  const here = isHost || !!membership?.checkedInAt;
  const room = useMeet(id, inside && here && !!event && hasExtra(event, "meet"));
  const checkIn = useCheckIn(id);
  const page = useRef<ScrollView>(null);
  const playing = !!room.me?.in;
  useEffect(() => page.current?.scrollTo({ y: 0, animated: true }), [playing]);
  const words = copy.meet;

  if (event && !memberLoading && !inside) {
    return <NotAvailable title={words.title} message={copy.live.liveModeIsFor} error={memberError} onRetry={retryMember} />;
  }
  if (!event && !loading && !memberLoading) {
    return <NotAvailable title={copy.live.thisPartyIsntHere} message={copy.live.itWasRemovedOr} error={error} onRetry={retry} />;
  }
  if (event && !hasExtra(event, "meet")) return <NotAvailable title={words.title} message={words.off} />;
  if (room.missing) return <NotAvailable title={words.soon} message={words.soonNote} />;
  return (
    <View className="flex-1 bg-app">
      <Header title={words.title} subtitle={event?.title} right={<InfoButton topic="meet" />} />
      {event && !memberLoading && !here ? (
        <EmptyState icon="party" title={words.checkInFirst} message={words.checkInFirstNote} actionTitle={words.checkIn} onAction={() => checkIn.run()} />
      ) : room.error ? (
        <LoadError error={room.error} onRetry={room.retry} />
      ) : !event || !userId || room.loading ? (
        <View className="gap-4 px-5 pt-4">
          <Skeleton className="h-36 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </View>
      ) : (
        <ScrollView ref={page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-6 px-5 pb-12 pt-1">
          {room.me?.in ? <Playing event={event} userId={userId} room={room} me={room.me} page={page} /> : <NotYet eventId={id} room={room} />}
        </ScrollView>
      )}
    </View>
  );
}

type Room = ReturnType<typeof useMeet>;

/** What it is, in three steps, and three questions. */
function NotYet({ eventId, room }: { eventId: string; room: Room }) {
  const words = copy.meet.join;
  const playing = room.street?.people.length ?? 0;
  return (
    <>
      <House lights={room.street?.lights ?? 0} mine={room.me?.lights ?? 0} />
      <View className="gap-2">
        <AppText variant="title">{words.hook}</AppText>
        <AppText>{words.lead}</AppText>
        {playing ? <AppText variant="bodySemibold">{copy.meet.board.playing(playing)}</AppText> : null}
      </View>
      <View className="gap-3">
        {words.steps.map((step, i) => (
          <View key={step} className="flex-row items-center gap-3">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-brand">
              <AppText variant="bodySemibold" maxFontSizeMultiplier={1.2} className="text-on-paint">
                {i + 1}
              </AppText>
            </View>
            <AppText className="flex-1">{step}</AppText>
          </View>
        ))}
      </View>
      <JoinMeet eventId={eventId} me={room.me} />
      <PeopleMet meets={room.meets} />
    </>
  );
}

function Playing({ event, userId, room, me, page }: { event: TipsyEvent; userId: string; room: Room; me: MyMeeting; page: RefObject<ScrollView | null> }) {
  const words = copy.meet;
  const { meets, now } = room;
  const street = room.street ?? EMPTY;
  const pair = pairWith(meets, now);
  const duel = duelOf(meets, userId, now);
  const asked = askedOf(meets, userId, now);
  const [tab, setTab] = useState<MeetKind>(pair || !duel ? "pair" : "duel");
  const [just, clear] = useJustDone(meets, room.loading);
  const [sheet, setSheet] = useState<"answers" | "stop" | null>(null);
  const leave = useMeetMove(event.id);
  const isHost = isEventHost(event, userId);
  // Who I'm sent to comes into view, whatever is above the tabs. What just happened is at the top.
  const tabsAt = useRef(0);
  const above = useRef(false);
  above.current = asked.length > 0 || !!just;
  const sentTo = pair?.id;
  const before = useRef(sentTo);
  useEffect(() => {
    if (before.current === sentTo) return;
    before.current = sentTo;
    page.current?.scrollTo({ y: sentTo && above.current ? tabsAt.current : 0, animated: true });
  }, [sentTo, page]);
  return (
    <>
      <House lights={street.lights} mine={me.lights} />
      {just ? <Happened meet={just} userId={userId} onClose={clear} /> : null}
      {asked.map((m) => (
        <Asked key={m.id} eventId={event.id} userId={userId} meet={m} />
      ))}
      <View onLayout={(e) => (tabsAt.current = e.nativeEvent.layout.y)}>
        <SegmentedControl<MeetKind>
          options={[
            { value: "pair", label: words.tabs.pair, icon: "chats" },
            { value: "face", label: words.tabs.face, icon: "search" },
            { value: "duel", label: words.tabs.duel, icon: "trophy" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === "face" ? (
        <Squares eventId={event.id} userId={userId} meets={meets} people={street.people} now={now} />
      ) : tab === "duel" ? (
        <Duels eventId={event.id} userId={userId} duel={duel} people={street.people} />
      ) : pair ? (
        <Meeting eventId={event.id} userId={userId} hostId={isHost ? null : event.hostId} meet={pair} />
      ) : (
        <FindSomebody eventId={event.id} me={me} alone={street.people.length < 2} again={meets.some((m) => m.kind === "pair" && m.state === "done")} />
      )}
      <Board street={street} userId={userId} />
      <PeopleMet meets={meets} />
      <View className="flex-row flex-wrap justify-center gap-2">
        <Button title={words.join.change} variant="ghost" size="sm" icon="edit" onPress={() => setSheet("answers")} />
        <Button title={words.stop.title} variant="ghost" size="sm" icon="signOut" onPress={() => setSheet("stop")} />
      </View>
      <Sheet visible={sheet === "answers"} onClose={() => setSheet(null)} label={words.join.change}>
        <ScrollView className="shrink" bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <JoinMeet eventId={event.id} me={me} onDone={() => setSheet(null)} />
        </ScrollView>
      </Sheet>
      <Dialog
        visible={sheet === "stop"}
        onClose={() => setSheet(null)}
        icon="signOut"
        title={words.stop.ask}
        message={words.stop.note}
        confirmTitle={words.stop.title}
        closeTitle={words.stop.stay}
        loading={leave.busy}
        onConfirm={() => leave.run({ do: "leave" })}
      />
    </>
  );
}
