import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { EventRow } from "@/components/events/EventRow";
import { HostAgain } from "@/components/events/HostAgain";
import { ClockFade, ProfileCover, StatRow, Traits } from "@/components/social/ProfileParts";
import { FrameWidth, TWO_COLUMNS, useFrame } from "@/hooks/useFrame";
import {
  Button,
  CountBadge,
  EmptyState,
  IconButton,
  ListRow,
  LoadError,
  PageTabs,
  RowGroup,
  RowSkeleton,
  SectionHeading,
} from "@/components/ui";
import { useAttendingEvents, useHostedEvents, useMyRequests } from "@/hooks/useEvents";
import { useFolds, type MoreRow } from "@/hooks/useFolds";
import { usePull } from "@/hooks/usePull";
import { useFriendships } from "@/hooks/useSocial";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { TipsyEvent, UserProfile } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

type Row =
  | { type: "heading"; key: string; title: string }
  | { type: "event"; key: string; event: TipsyEvent; past: boolean }
  | MoreRow;
/** How many of one kind are shown at first. */
const FIRST = 4;

const isOver = (e: TipsyEvent) => ["ended", "cancelled"].includes(deriveEventState(e));

/** What is coming first, the soonest on top. Then what was, the latest on top. */
const toRows = (events: TipsyEvent[], fold: ReturnType<typeof useFolds>["fold"]): Row[] => {
  const ahead = events.filter((e) => !isOver(e)).sort((a, b) => a.startsAt - b.startsAt);
  const off = events.filter((e) => e.status === "cancelled");
  const past = events.filter((e) => isOver(e) && e.status !== "cancelled");
  const part = (key: string, title: string, list: TipsyEvent[], over: boolean): Row[] => {
    if (list.length === 0) return [];
    const { shown, more } = fold(key, list);
    return [{ type: "heading", key, title }, ...shown.map((event) => ({ type: "event" as const, key: event.id, event, past: over })), ...more];
  };
  return [
    ...part("ahead", copy.profile.comingUp, ahead, false),
    ...part("past", copy.profile.beenAndGone, past, true),
    // Called off is not the same as been there, and its date can still be ahead.
    ...part("off", copy.profile.calledOff, off, true),
  ];
};

function Top({ me, hasHosted }: { me: UserProfile; hasHosted: boolean }) {
  const router = useRouter();
  const { accepted, incoming } = useFriendships();
  const { requests } = useMyRequests();
  const waiting = requests.filter((r) => r.status === "pending").length;
  const { stats } = me;
  return (
    <>
      <ProfileCover profile={me}>
        <Button title={copy.common.editProfile} icon="edit" variant="glass" size="sm" onPress={() => router.push("/edit-profile")} />
        <IconButton icon="settings" label={copy.profile.settings} look="glass" onPress={() => router.push("/settings")} />
      </ProfileCover>
      <View className="gap-6 px-5 pt-6">
        <Traits profile={me} />
        <StatRow
          stats={[
            { label: copy.profile.hosted, value: stats.hosted },
            { label: copy.profile.beenTo, value: stats.attended },
            ...(stats.ratingCount > 0 ? [{ label: copy.profile.asAHost, value: stats.rating, rating: true }] : []),
          ]}
        />
        <RowGroup>
          <ListRow
            icon="people"
            title={copy.common.friends}
            subtitle={
              incoming.length > 0
                ? copy.profile.toBeFriends(incoming.length)
                : accepted.length > 0
                  ? copy.profile.countFriends(accepted.length)
                  : copy.profile.findThePeopleYou
            }
            right={<CountBadge count={incoming.length} />}
            chevron
            onPress={() => router.push("/friends")}
          />
          <ListRow
            icon="send"
            title={copy.profile.partiesYouAskedFor}
            subtitle={waiting > 0 ? copy.profile.waitingForAnAnswer(waiting) : copy.profile.everyPartyYouAsked}
            chevron
            onPress={() => router.push("/requests")}
          />
          {hasHosted ? (
            <ListRow
              icon="numbers"
              title={copy.profile.yourParties}
              subtitle={copy.profile.whoCameWhoAsked}
              chevron
              onPress={() => router.push("/dashboard")}
            />
          ) : null}
        </RowGroup>
      </View>
    </>
  );
}

/** How wide the part about me is, next to my nights. */
const BESIDE = 420;

/** Me: who I am here, my people, and every night of mine. */
export default function Profile() {
  const router = useRouter();
  const me = useMyProfile();
  const userId = useMyUserId() ?? undefined;
  const hosted = useHostedEvents(userId);
  const attending = useAttendingEvents(userId);
  const [tab, setTab] = useState<"hosting" | "going">("hosting");
  const shown = tab === "hosting" ? hosted : attending;
  const { open, fold, draw } = useFolds(FIRST);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `fold` only depends on `open`.
  const rows = useMemo(() => toRows(shown.data ?? [], fold), [shown.data, open]);
  const pull = usePull(() => Promise.all([hosted.refetch(), attending.refetch()]));

  const { width } = useFrame();

  if (!me) return <View className="flex-1 bg-app" />;

  // In a wide window who I am stays, beside my nights.
  const beside = width >= TWO_COLUMNS;
  const top = <Top me={me} hasHosted={(hosted.data ?? []).length > 0} />;

  const nights = (
    <FlashList
      data={rows}
      maintainVisibleContentPosition={{ disabled: true }}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.type}
      renderItem={({ item }) =>
        item.type === "heading" ? (
          <SectionHeading title={item.title} className="px-5 pb-1 pt-4" />
        ) : item.type === "more" ? (
          draw(item)
        ) : (
          <View className="px-5 py-1">
            <EventRow
              event={item.event}
              right={item.past && tab === "hosting" ? <HostAgain event={item.event} /> : undefined}
            />
          </View>
        )
      }
      ListHeaderComponent={
        <View>
          {beside ? null : top}
          <PageTabs
            className="mt-6"
            value={tab}
            onChange={setTab}
            options={[
              { value: "hosting", label: copy.profile.hosting, icon: "party" },
              { value: "going", label: copy.profile.going, icon: "ticket" },
            ]}
          />
        </View>
      }
      ListEmptyComponent={
        shown.error ? (
          <LoadError error={shown.error} onRetry={shown.refetch} />
        ) : shown.isLoading ? (
          <View className="px-5">
            <RowSkeleton />
            <RowSkeleton />
          </View>
        ) : tab === "hosting" ? (
          <EmptyState
            icon="door"
            title={copy.profile.noPartiesOfYours}
            message={copy.profile.pickANightAnd}
            actionTitle={copy.common.hostAParty}
            onAction={() => router.push("/event/new")}
          />
        ) : (
          <EmptyState
            icon="ticket"
            title={copy.profile.noPlansYet}
            message={copy.profile.askSomewhere}
            actionTitle={copy.common.findAParty}
            onAction={() => router.push("/(tabs)/explore")}
          />
        )
      }
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 130 }}
      {...pull}
    />
  );

  return (
    <View className="flex-1 bg-app">
      {beside ? (
        <View className="flex-1 flex-row">
          <ScrollView className="grow-0 border-r border-line" style={{ width: BESIDE }} contentContainerStyle={{ paddingBottom: 40 }}>
            <FrameWidth width={BESIDE}>{top}</FrameWidth>
          </ScrollView>
          <View className="min-w-0 flex-1 items-center">
            <View className="w-full max-w-[820px] flex-1">{nights}</View>
          </View>
        </View>
      ) : (
        nights
      )}
      <ClockFade />
    </View>
  );
}
