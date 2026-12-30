import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { EventRow } from "@/components/events/EventRow";
import { HostAgain } from "@/components/events/HostAgain";
import { ProfileCover, StatRow, Traits } from "@/components/social/ProfileParts";
import {
  Button,
  CountBadge,
  EmptyState,
  IconButton,
  ListRow,
  LoadError,
  RowGroup,
  RowSkeleton,
  SectionHeading,
  SegmentedControl,
} from "@/components/ui";
import { useAttendingEvents, useHostedEvents, useMyRequests } from "@/hooks/useEvents";
import { usePull } from "@/hooks/usePull";
import { useFriendships } from "@/hooks/useSocial";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { TipsyEvent, UserProfile } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

type Row =
  | { type: "heading"; key: string; title: string }
  | { type: "event"; key: string; event: TipsyEvent; past: boolean };

const isOver = (e: TipsyEvent) => ["ended", "cancelled"].includes(deriveEventState(e));

/** What is coming first, the soonest on top. Then what was, the latest on top. */
const toRows = (events: TipsyEvent[]): Row[] => {
  const ahead = events.filter((e) => !isOver(e)).sort((a, b) => a.startsAt - b.startsAt);
  const past = events.filter(isOver);
  const part = (key: string, title: string, list: TipsyEvent[], over: boolean): Row[] =>
    list.length === 0
      ? []
      : [
          { type: "heading", key, title },
          ...list.map((event) => ({ type: "event" as const, key: event.id, event, past: over })),
        ];
  return [...part("ahead", copy.profile.comingUp, ahead, false), ...part("past", copy.profile.beenAndGone, past, true)];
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
            ...(stats.ratingCount > 0 ? [{ label: copy.profile.asAHost, value: copy.common.rating(stats.rating.toFixed(1)) }] : []),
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
            icon="knock"
            title={copy.profile.doorsYouKnockedOn}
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

/** Me: who I am here, my people, and every night of mine. */
export default function Profile() {
  const router = useRouter();
  const me = useMyProfile();
  const userId = useMyUserId() ?? undefined;
  const hosted = useHostedEvents(userId);
  const attending = useAttendingEvents(userId);
  const [tab, setTab] = useState<"hosting" | "going">("hosting");
  const shown = tab === "hosting" ? hosted : attending;
  const rows = useMemo(() => toRows(shown.data ?? []), [shown.data]);
  const pull = usePull(() => Promise.all([hosted.refetch(), attending.refetch()]));

  if (!me) return <View className="flex-1 bg-app" />;

  return (
    <View className="flex-1 bg-app">
      <FlashList
        data={rows}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) =>
          item.type === "heading" ? (
            <SectionHeading title={item.title} className="px-5 pb-1 pt-4" />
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
            <Top me={me} hasHosted={(hosted.data ?? []).length > 0} />
            <View className="px-5 pb-1 pt-8">
              <SegmentedControl
                value={tab}
                onChange={setTab}
                options={[
                  { value: "hosting", label: copy.profile.hosting },
                  { value: "going", label: copy.profile.going },
                ]}
              />
            </View>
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
              message={copy.profile.knockOnADoor}
              actionTitle={copy.common.findAParty}
              onAction={() => router.push("/(tabs)/explore")}
            />
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
        {...pull}
      />
    </View>
  );
}
