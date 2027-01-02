import React, { useMemo } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import {
  AnimatedPressable,
  AppText,
  Button,
  EmptyState,
  Header,
  IconButton,
  LoadError,
  RowSkeleton,
  SectionHeading,
  useToast,
} from "@/components/ui";
import { SeenLine } from "@/components/pings/SeenLine";
import { useAction } from "@/hooks/useAction";
import { useCancelJoinRequest, useMyRequests } from "@/hooks/useEvents";
import { useFolds, type MoreRow } from "@/hooks/useFolds";
import { getApi } from "@/services/api";
import type { EventRequest, RequestStatus } from "@/types/models";
import { fromNow, whenOf } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

/** What an answer means. */
const STANDING: Record<RequestStatus, string> = {
  pending: copy.askedFor.waitingForTheHost,
  approved: copy.common.youreIn,
  rejected: copy.askedFor.noSpotForYou,
  blocked: copy.askedFor.theHostClosedThis,
  cancelled: copy.askedFor.youTookItBack,
};

function RequestRow({ request }: { request: EventRequest }) {
  const router = useRouter();
  const toast = useToast();
  const cancel = useCancelJoinRequest(request.eventId);
  const withdraw = useAction(
    async () => {
      await cancel.mutateAsync();
      toast.show("info", copy.askedFor.requestTakenBack);
    },
    { title: copy.askedFor.couldntTakeItBack },
  );
  const { data: event, isPending } = useQuery({
    queryKey: ["events", "detail-lite", request.eventId],
    queryFn: () => getApi().getEvent(request.eventId),
    staleTime: 120_000,
  });

  const state = event ? deriveEventState(event) : null;
  const over = state === "ended" || state === "cancelled";
  const waiting = request.status === "pending" && !over;
  const words = STANDING[request.status];
  const gone = !event && !isPending;
  const left = request.takenBack ? copy.askedFor.theHostTookItBack : request.left ? copy.askedFor.youCouldntMakeIt : words;
  const said =
    state === "cancelled" ? copy.askedFor.calledOff : over && request.status === "pending" ? copy.askedFor.theNightPassedWithout : left;

  return (
    <View className="flex-row items-center gap-3">
      <AnimatedPressable
        pressScale={1}
        pressOpacity={0.6}
        disabled={gone}
        isStatus
        onPress={() => router.push(`/event/${request.eventId}`)}
        className="flex-1 flex-row items-center gap-4 py-2"
      >
        <PartyPhoto
          category={event?.category}
          coverUrl={event?.coverUrl}
          width={72}
          height={72}
          style={{ borderRadius: 14, opacity: gone || state === "cancelled" ? 0.5 : 1 }}
        />
        <View className="flex-1 gap-0.5">
          <AppText variant="subheading" numberOfLines={2}>
            {event?.title ?? (isPending ? copy.askedFor.lookingItUp : copy.askedFor.thisPartyIsntHere)}
          </AppText>
          {event ? (
            <AppText variant="caption" numberOfLines={2}>
              {whenOf(event)}, {event.location.approx.areaLabel}
            </AppText>
          ) : null}
          <AppText
            variant="captionMedium"
            className={request.status === "approved" && !over ? "text-success" : waiting ? "text-action" : undefined}
          >
            {said}
            {waiting ? copy.askedFor.asked(fromNow(request.createdAt)) : ""}
          </AppText>
          {waiting && event ? (
            <SeenLine host={event.host.displayName.split(" ")[0]!} seen={!!request.seenAt} />
          ) : null}
        </View>
      </AnimatedPressable>
      {waiting ? (
        <Button
          title={copy.askedFor.takeBack}
          accessibilityLabel={event ? copy.askedFor.takeBackYourRequest(event.title) : copy.askedFor.takeBackAnyRequest}
          variant="secondary"
          size="sm"
          loading={withdraw.busy}
          onPress={() => withdraw.run()}
        />
      ) : null}
    </View>
  );
}

const PARTS: { title: string; holds: RequestStatus[] }[] = [
  { title: copy.askedFor.waiting, holds: ["pending"] },
  { title: copy.common.youreIn, holds: ["approved"] },
  { title: copy.askedFor.closedDoors, holds: ["rejected", "blocked", "cancelled"] },
];
type Row = { type: "heading"; key: string; title: string } | { type: "request"; key: string; request: EventRequest } | MoreRow;
/** How many of one kind are shown at first. */
const FIRST = 5;

/** Every party I asked to join, and what came of it. */
export default function MyRequests() {
  const router = useRouter();
  const { requests, loading, error, retry } = useMyRequests();
  const { open, fold, draw } = useFolds(FIRST);
  const rows = useMemo<Row[]>(
    () =>
      PARTS.flatMap(({ title, holds }) => {
        const part = requests.filter((r) => holds.includes(r.status));
        const { shown, more } = fold(title, part);
        return part.length
          ? [
              { type: "heading" as const, key: title, title },
              ...shown.map((request) => ({ type: "request" as const, key: request.id, request })),
              ...more,
            ]
          : [];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fold` only depends on `open`.
    [requests, open],
  );

  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.askedFor.partiesYouAskedFor}
        right={<IconButton icon="key" label={copy.namedKeys.gotACode} onPress={() => router.push("/invite")} />}
      />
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
            <View className="px-5">
              <RequestRow request={item.request} />
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 }}
        ListEmptyComponent={
          error ? (
            <LoadError error={error} onRetry={retry} />
          ) : loading ? (
            <View className="px-5">
              <RowSkeleton />
              <RowSkeleton />
            </View>
          ) : (
            <EmptyState
              icon="send"
              title={copy.askedFor.youHaventAskedYet}
              message={copy.askedFor.askToJoinA}
              actionTitle={copy.common.findAParty}
              onAction={() => router.push("/(tabs)/explore")}
            />
          )
        }
      />
    </View>
  );
}
