import React, { useMemo } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Door, type DoorState } from "@/components/door/Door";
import { Icon } from "@/components/icons/Icon";
import {
  AnimatedPressable,
  AppText,
  Button,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
  SectionHeading,
  useToast,
} from "@/components/ui";
import { categoryMeta } from "@/constants/events";
import { SeenLine } from "@/components/pings/SeenLine";
import { useAction } from "@/hooks/useAction";
import { useCancelJoinRequest, useMyRequests } from "@/hooks/useEvents";
import { getApi } from "@/services/api";
import type { EventRequest, RequestStatus } from "@/types/models";
import { eventDate, fromNow } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

/** How the door stands, and what that means. */
const STANDING: Record<RequestStatus, { door: DoorState; words: string }> = {
  pending: { door: "ajar", words: copy.knocked.waitingForTheHost },
  approved: { door: "open", words: copy.common.youreIn },
  rejected: { door: "closed", words: copy.knocked.noSpotForYou },
  blocked: { door: "closed", words: copy.knocked.theHostClosedThis },
  cancelled: { door: "dark", words: copy.knocked.youTookItBack },
};

function RequestRow({ request }: { request: EventRequest }) {
  const router = useRouter();
  const toast = useToast();
  const cancel = useCancelJoinRequest(request.eventId);
  const withdraw = useAction(
    async () => {
      await cancel.mutateAsync();
      toast.show("info", copy.knocked.requestTakenBack);
    },
    { title: copy.knocked.couldntTakeItBack },
  );
  const { data: event, isPending } = useQuery({
    queryKey: ["events", "detail-lite", request.eventId],
    queryFn: () => getApi().getEvent(request.eventId),
    staleTime: 120_000,
  });

  const state = event ? deriveEventState(event) : null;
  const over = state === "ended" || state === "cancelled";
  const waiting = request.status === "pending" && !over;
  const { door, words } = STANDING[request.status];
  const { icon, paint } = categoryMeta(event?.category ?? "house");
  const gone = !event && !isPending;
  const left = request.takenBack ? copy.knocked.theHostTookItBack : request.left ? copy.knocked.youCouldntMakeIt : words;
  const said =
    state === "cancelled" ? copy.knocked.calledOff : over && request.status === "pending" ? copy.knocked.theNightPassedWithout : left;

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
        <Door
          size={52}
          paint={paint}
          state={gone || state === "cancelled" ? "dark" : door}
          sign={event ? <Icon name={icon} size={22} onPaint /> : undefined}
        />
        <View className="flex-1 gap-0.5">
          <AppText variant="subheading" numberOfLines={2}>
            {event?.title ?? (isPending ? copy.knocked.lookingItUp : copy.knocked.thisPartyIsntHere)}
          </AppText>
          {event ? (
            <AppText variant="caption" numberOfLines={2}>
              {eventDate(event.startsAt, event.timezone)}, {event.location.approx.areaLabel}
            </AppText>
          ) : null}
          <AppText
            variant="captionMedium"
            className={request.status === "approved" && !over ? "text-success" : waiting ? "text-action" : undefined}
          >
            {said}
            {waiting ? copy.knocked.asked(fromNow(request.createdAt)) : ""}
          </AppText>
          {waiting && event ? (
            <SeenLine host={event.host.displayName.split(" ")[0]!} seen={!!request.seenAt} />
          ) : null}
        </View>
      </AnimatedPressable>
      {waiting ? (
        <Button
          title={copy.knocked.takeBack}
          accessibilityLabel={event ? copy.knocked.takeBackYourRequest(event.title) : copy.knocked.takeBackAnyRequest}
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
  { title: copy.knocked.waiting, holds: ["pending"] },
  { title: copy.common.youreIn, holds: ["approved"] },
  { title: copy.knocked.closedDoors, holds: ["rejected", "blocked", "cancelled"] },
];
type Row = { type: "heading"; key: string; title: string } | { type: "request"; key: string; request: EventRequest };

/** Every party I asked to join, and what came of it. */
export default function MyRequests() {
  const router = useRouter();
  const { requests, loading, error, retry } = useMyRequests();
  const rows = useMemo<Row[]>(
    () =>
      PARTS.flatMap(({ title, holds }) => {
        const part = requests.filter((r) => holds.includes(r.status));
        return part.length
          ? [
              { type: "heading" as const, key: title, title },
              ...part.map((request) => ({ type: "request" as const, key: request.id, request })),
            ]
          : [];
      }),
    [requests],
  );

  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.knocked.doorsYouKnockedOn}
        right={<Button title={copy.namedKeys.gotACode} icon="key" variant="secondary" size="sm" onPress={() => router.push("/invite")} />}
      />
      <FlashList
        data={rows}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) =>
          item.type === "heading" ? (
            <SectionHeading title={item.title} className="px-5 pb-1 pt-4" />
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
              icon="knock"
              title={copy.knocked.youHaventKnockedYet}
              message={copy.knocked.askToJoinA}
              actionTitle={copy.common.findAParty}
              onAction={() => router.push("/(tabs)/explore")}
            />
          )
        }
      />
    </View>
  );
}
