import React, { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { EventRow } from "@/components/events/EventRow";
import { HostAgain } from "@/components/events/HostAgain";
import { StatRow } from "@/components/social/ProfileParts";
import {
  BottomBar,
  Button,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
  SectionHeading,
} from "@/components/ui";
import type { IconName } from "@/components/icons/Icon";
import { useHostedEvents } from "@/hooks/useEvents";
import { useFolds, type MoreRow } from "@/hooks/useFolds";
import { usePull } from "@/hooks/usePull";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

type Part = "door" | "live" | "ahead" | "past";
type Row =
  | { type: "heading"; key: string; title: string; icon?: IconName }
  | { type: "event"; key: string; event: TipsyEvent; part: Part }
  | MoreRow;
/** How many of one kind are shown at first. */
const FIRST = 4;

const HEADING: Record<Part, { title: string; icon?: IconName }> = {
  door: { title: copy.hosting.atYourDoor, icon: "addPerson" },
  live: { title: copy.common.onNow, icon: "live" },
  ahead: { title: copy.hosting.comingUp },
  past: { title: copy.hosting.worthAnotherRound },
};

/** The host is on their own list. */
const guestsOf = (e: TipsyEvent) => Math.max(0, e.counts.approved - 1);

const partOf = (e: TipsyEvent): Part | null => {
  const state = deriveEventState(e);
  if (state === "cancelled") return null;
  if (state === "ended") return "past";
  // Someone waiting comes before everything, also at a party that is on.
  if (e.counts.pending > 0) return "door";
  return state === "live" ? "live" : "ahead";
};

/** My parties as their host: who is waiting for me, what is next, and how it went. */
export default function HostDashboard() {
  const router = useRouter();
  const me = useMyProfile();
  const hosted = useHostedEvents(useMyUserId() ?? undefined);
  const pull = usePull(hosted.refetch);
  const { open, fold, draw } = useFolds(FIRST);

  const { rows, guests, nights } = useMemo(() => {
    const events = hosted.data ?? [];
    const parts: Record<Part, TipsyEvent[]> = { door: [], live: [], ahead: [], past: [] };
    events.forEach((e) => {
      const part = partOf(e);
      if (part) parts[part].push(e);
    });
    [parts.door, parts.live, parts.ahead].forEach((list) => list.sort((a, b) => a.startsAt - b.startsAt));
    const order: Part[] = ["door", "live", "ahead", "past"];
    return {
      rows: order.flatMap((part): Row[] => {
        if (parts[part].length === 0) return [];
        const { shown, more } = fold(part, parts[part]);
        return [
          { type: "heading", key: part, ...HEADING[part] },
          ...shown.map((event) => ({ type: "event" as const, key: event.id, event, part })),
          ...more,
        ];
      }),
      guests: parts.past.reduce((sum, e) => sum + guestsOf(e), 0),
      nights: parts.past.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fold` only depends on `open`.
  }, [hosted.data, open]);

  const noteFor = (event: TipsyEvent, part: Part) =>
    part === "door"
      ? copy.hosting.countPeopleWaiting(event.counts.pending)
      : part === "past"
        ? copy.hosting.pastParty(guestsOf(event), event.counts.media)
        : undefined;

  return (
    <View className="flex-1 bg-app">
      <Header title={copy.hosting.yourParties} />
      <FlashList
        data={rows}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) =>
          item.type === "heading" ? (
            <SectionHeading title={item.title} icon={item.icon} className="px-5 pb-1 pt-5" />
          ) : item.type === "more" ? (
            draw(item)
          ) : (
            <View className="px-5 py-1">
              <EventRow
                event={item.event}
                note={noteFor(item.event, item.part)}
                to={item.part === "door" ? `/event/${item.event.id}/requests` : undefined}
                right={item.part === "past" ? <HostAgain event={item.event} /> : undefined}
              />
            </View>
          )
        }
        ListHeaderComponent={
          nights > 0 ? (
            <View className="px-5 pt-1">
              <StatRow
                stats={[
                  { label: nights === 1 ? copy.common.night : copy.hosting.nights, value: nights },
                  { label: guests === 1 ? copy.hosting.guest : copy.hosting.guests, value: guests },
                  ...(me && me.stats.ratingCount > 0
                    ? [{ label: copy.hosting.ratedByGuests, value: me.stats.rating, rating: true }]
                    : []),
                ]}
              />
            </View>
          ) : null
        }
        ListEmptyComponent={
          hosted.error ? (
            <LoadError error={hosted.error} onRetry={hosted.refetch} />
          ) : hosted.isLoading ? (
            <View className="px-5">
              <RowSkeleton />
              <RowSkeleton />
            </View>
          ) : (
            <EmptyState
              icon="calendar"
              title={copy.hosting.nothingHostedYet}
              message={copy.hosting.yourPartiesWhosWaiting}
            />
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        {...pull}
      />
      <BottomBar>
        <Button title={copy.common.hostAParty} icon="door" size="lg" fullWidth onPress={() => router.push("/event/new")} />
      </BottomBar>
    </View>
  );
}
