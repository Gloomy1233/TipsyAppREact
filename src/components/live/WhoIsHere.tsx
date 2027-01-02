import React, { useMemo } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { UserRow } from "@/components/social/UserRow";
import { AppText, Badge, EmptyState, LoadError, RowSkeleton, SectionHeading } from "@/components/ui";
import { useNow } from "@/hooks/useNow";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import type { useEventMembers } from "@/hooks/useEvents";
import { useFriendships } from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import type { EventMember, LiveNow } from "@/types/models";
import { shortTime } from "@/utils/datetime";
import { factLine } from "@/utils/format";
import { copy } from "@/copy";

type Row = { type: "heading"; key: string; title: string } | { type: "person"; key: string; member: EventMember };

/** For the introducer while it is their turn: how many are new, never who. */
function NewHere({ guests, now }: { guests: EventMember[]; now: number }) {
  const myId = useMyUserId();
  const mine = guests.find((m) => m.userId === myId);
  const job = mine?.job;
  const mineNow = job?.kind === "introducer" && job.startsAt <= now && job.endsAt > now;
  const { data } = useSubscription<LiveNow>(
    mine && mineNow ? (cb, onError) => getApi().subscribeLiveNow(mine.eventId, cb, onError) : null,
    [mine?.eventId, mineNow],
  );
  if (!data?.newHere) return null;
  return (
    <AppText variant="bodyMedium" className="px-5 pt-3">
      {copy.jobs.newHere(data.newHere)}
    </AppText>
  );
}

/** Whoever runs the party is there. They don't check in at their own door. */
const isHere = (m: EventMember) => m.role !== "guest" || !!m.checkedInAt;

/** Who has arrived, my friends first, and who is still on the way. */
export function WhoIsHere({ guests, top }: { guests: ReturnType<typeof useEventMembers>; /** What needs an answer now. */ top?: React.ReactNode }) {
  const myId = useMyUserId();
  const { accepted } = useFriendships();
  const jobs = guests.members.flatMap((m) => (m.job ? [m.job.startsAt, m.job.endsAt] : []));
  const now = useNow(...jobs);
  const rows = useMemo<Row[]>(() => {
    const friends = new Set(accepted.flatMap((f) => f.userIds));
    const here = guests.members.filter(isHere);
    const isFriend = (m: EventMember) => m.userId !== myId && friends.has(m.userId);
    const part = (title: string, members: EventMember[]): Row[] =>
      members.length
        ? [
            { type: "heading", key: title, title: `${title} (${members.length})` },
            ...members.map((member) => ({ type: "person" as const, key: member.id, member })),
          ]
        : [];
    return [
      ...part(copy.whoIsHere.friendsWhoAreHere, here.filter(isFriend)),
      ...part(copy.whoIsHere.hereNow, here.filter((m) => !isFriend(m))),
      ...part(copy.whoIsHere.notHereYet, guests.members.filter((m) => !isHere(m))),
    ];
  }, [guests.members, accepted, myId]);

  return (
    <FlashList
      data={rows}
      extraData={now}
      ListHeaderComponent={
        <>
          <View className="px-5">{top}</View>
          <NewHere guests={guests.members} now={now} />
        </>
      }
      maintainVisibleContentPosition={{ disabled: true }}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.type}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 24 }}
      renderItem={({ item }) => {
        if (item.type === "heading") return <SectionHeading title={item.title} className="px-5 pb-1 pt-4" />;
        const { userId, user, role, plusOnes, checkedInAt, job } = item.member;
        const facts = factLine([
          role === "host" ? copy.whoIsHere.host : role === "cohost" ? copy.whoIsHere.coHost : null,
          userId === myId ? copy.common.you : null,
          plusOnes > 0 ? copy.whoIsHere.brings(plusOnes) : null,
          checkedInAt ? copy.whoIsHere.inSince(shortTime(checkedInAt)) : null,
        ]);
        return (
          <View className="px-5">
            <UserRow
              userId={userId}
              name={user.displayName}
              avatarUrl={user.avatarUrl}
              right={
                job && job.startsAt <= now && job.endsAt > now ? (
                  <Badge label={copy.jobs.until(copy.jobs.short[job.kind], shortTime(job.endsAt))} tone="brand" className="self-center" />
                ) : undefined
              }
              subtitle={facts || copy.whoIsHere.onTheList}
            />
          </View>
        );
      }}
      ListEmptyComponent={
        guests.error ? (
          <LoadError error={guests.error} onRetry={guests.retry} />
        ) : guests.loading ? (
          <View className="px-5">
            <RowSkeleton />
            <RowSkeleton />
          </View>
        ) : (
          <EmptyState icon="person" title={copy.whoIsHere.nobodyYet} message={copy.whoIsHere.everyoneOnTheList} />
        )
      }
    />
  );
}
