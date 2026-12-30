import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import type { EventRequest, TipsyEvent } from "@/types/models";
import {
  useEvent,
  useEventRequests,
  useRespondToRequest,
} from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useMarkSeen } from "@/hooks/usePings";
import { deriveEventState, isEventHost, placesLeft } from "@/utils/eventState";
import { useMyUserId } from "@/store/authStore";
import { fromNow } from "@/utils/datetime";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Header,
  IconButton,
  LoadError,
  NotAvailable,
  RowSkeleton,
  Screen,
  SegmentedControl,
  useToast,
} from "@/components/ui";
import { copy } from "@/copy";

/** Most of the card is there to be read. How long it takes: `useMarkSeen`. */
const LOOKED_AT = { itemVisiblePercentThreshold: 60, minimumViewTime: 100 };

/** What the host should know before letting someone in. */
function ageNote(age: number | null, minAge: number | null): string | null {
  if (age === null) return minAge ? copy.door.ageNotGiven : null;
  return minAge && age < minAge ? copy.door.under(minAge) : null;
}

function RequestCard({ request, event }: { request: EventRequest; event: TipsyEvent | null }) {
  const router = useRouter();
  const toast = useToast();
  const respond = useRespondToRequest();
  const openDm = useOpenDm();
  // Neither can be undone, so both ask first.
  const [confirm, setConfirm] = useState<"remove" | "block">("remove");
  const [asking, setAsking] = useState(false);
  const ask = (what: "remove" | "block") => {
    setConfirm(what);
    setAsking(true);
  };
  const people = 1 + request.plusOnes;
  const fits = !event || people <= placesLeft(event);
  const over = !!event && ["ended", "cancelled"].includes(deriveEventState(event));
  const warning = ageNote(request.user.age, event?.minAge ?? null);

  const answer = useAction(
    async (decision: "approved" | "rejected" | "blocked") => {
      await respond.mutateAsync({ requestId: request.id, decision });
      setAsking(false);
      if (decision === "approved") toast.show("success", copy.door.isIn(request.user.displayName));
      else if (request.status === "approved")
        toast.show("info", copy.door.isOffTheList(request.user.displayName));
      else if (decision === "blocked") toast.show("info", copy.door.theyCantAskAgain);
    },
    { title: copy.door.thatDidntGoThrough },
  );
  const act = answer.run;
  const message = () => openDm.run(request.userId);
  const waiting = request.status === "pending";
  const canLetIn = (waiting || request.status === "rejected") && !over;

  return (
    <Card className="mb-3 gap-3 p-4">
      <View className="flex-row items-start gap-2">
        <AnimatedPressable
          accessibilityHint={copy.common.opensTheirProfile}
          className="flex-1 flex-row items-center gap-3"
          onPress={() => router.push(`/user/${request.userId}`)}
        >
          <Avatar
            uri={request.user.avatarUrl}
            name={request.user.displayName}
            size="lg"
          />
          <View className="flex-1">
            <AppText variant="subheading">{request.user.displayName}</AppText>
            <AppText variant="caption">
              @{request.user.handle}
              {request.user.age ? `, ${request.user.age}` : ""}
            </AppText>
            <AppText variant="caption">
              {copy.door.beenToAsked(request.user.attended, fromNow(request.createdAt))}
            </AppText>
            {request.plusOnes > 0 ? (
              <AppText variant="captionMedium" className="mt-0.5 text-ink">
                {copy.door.brings(request.plusOnes)}
              </AppText>
            ) : null}
            {warning && (
              <AppText variant="captionMedium" className="mt-0.5 text-warning">
                {warning}
              </AppText>
            )}
          </View>
          {request.status === "pending" || request.status === "approved" ? null : (
            <Badge
              label={{ rejected: copy.door.passed, blocked: copy.door.blocked, cancelled: copy.door.withdrawn }[request.status]}
              tone={request.status === "blocked" ? "danger" : "neutral"}
            />
          )}
        </AnimatedPressable>
        {waiting && !over ? (
          <IconButton
            icon="hide"
            label={copy.door.blockFromThisParty(request.user.displayName)}
            look="plain"
            className="-mr-2.5 -mt-2.5"
            disabled={answer.busy}
            onPress={() => ask("block")}
          />
        ) : null}
      </View>

      {request.message ? (
        <View className="rounded-md bg-sunken px-3.5 py-2.5">
          <AppText variant="body">
            “{request.message}”
          </AppText>
        </View>
      ) : null}

      {canLetIn && !fits && (
        <AppText variant="caption" className="text-warning">
          {copy.door.wontFitLeft(people, placesLeft(event!))}
        </AppText>
      )}

      {canLetIn ? (
        <View className="flex-row gap-2">
          <Button
            title={waiting ? copy.door.letIn : copy.door.letInAfterAll}
            variant={waiting ? "success" : "secondary"}
            icon="doorOpen"
            className="flex-[2] px-2"
            haptic="success"
            loading={answer.busy}
            disabled={!fits}
            onPress={() => act("approved")}
          />
          {waiting ? (
            <Button
              title={copy.door.pass}
              variant="secondary"
              className="flex-1 px-2"
              disabled={answer.busy}
              onPress={() => act("rejected")}
            />
          ) : null}
          <IconButton
            icon="chats"
            label={copy.door.message(request.user.displayName)}
            loading={openDm.busy}
            onPress={message}
          />
        </View>
      ) : null}

      {request.status === "approved" && !over ? (
        <View className="flex-row gap-2">
          <Button
            title={copy.common.message}
            icon="chats"
            variant="secondary"
            className="flex-1 px-2"
            loading={openDm.busy}
            onPress={message}
          />
          <Button title={copy.common.remove} variant="ghost" className="flex-1 px-2" onPress={() => ask("remove")} />
        </View>
      ) : null}

      <Dialog
        visible={asking}
        onClose={() => setAsking(false)}
        icon="door"
        title={
          confirm === "remove"
            ? copy.door.takeOffTheList(request.user.displayName)
            : copy.door.askBlock(request.user.displayName)
        }
        message={
          confirm === "remove"
            ? copy.door.theyLoseTheChat
            : copy.door.theyCantAskAgainFor
        }
        confirmTitle={confirm === "remove" ? copy.door.removeFromTheParty : copy.door.block}
        onConfirm={() => act("blocked")}
        danger
        loading={answer.busy}
        error={answer.error}
        closeTitle={confirm === "remove" ? copy.door.keepThemIn : copy.door.notNow}
      />
    </Card>
  );
}

export default function EventRequests() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { event, loading: eventLoading, error: eventError, retry: retryEvent } = useEvent(id);
  const isHost = isEventHost(event, userId);
  const { requests, loading, error, retry } = useEventRequests(isHost ? id : undefined);
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");

  const filtered = useMemo(
    () =>
      requests.filter((r) =>
        tab === "pending"
          ? r.status === "pending"
          : tab === "approved"
            ? r.status === "approved"
            : r.status === "rejected" || r.status === "blocked",
      ),
    [requests, tab],
  );
  const onViewableItemsChanged = useMarkSeen(filtered);
  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const inCount = requests.filter((r) => r.status === "approved").length;

  if (!eventLoading && !isHost) {
    return (
      <NotAvailable
        title={copy.door.hostOnly}
        message={copy.door.onlyThePeopleRunning}
        error={eventError}
        onRetry={retryEvent}
      />
    );
  }

  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.door.atTheDoor}
        subtitle={
          event
            ? copy.door.inLeft(event.title, event.counts.approved, placesLeft(event))
            : undefined
        }
      />
      <Screen safeTop={false} padded={false}>
        <View className="px-5 pb-3">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: "pending", label: copy.door.waiting(pendingCount) },
              { value: "approved", label: copy.door.in(inCount) },
              { value: "rejected", label: copy.door.passed },
            ]}
          />
        </View>
        <FlashList
          data={filtered}
          maintainVisibleContentPosition={{ disabled: true }}
          keyExtractor={(r) => r.id}
          viewabilityConfig={LOOKED_AT}
          onViewableItemsChanged={onViewableItemsChanged}
          renderItem={({ item }) => (
            <View className="px-5">
              <RequestCard request={item} event={event} />
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40, paddingTop: 4 }}
          ListEmptyComponent={
            error ? (
              <LoadError error={error} onRetry={retry} />
            ) : loading || eventLoading ? (
              <View className="px-5">
                <RowSkeleton />
                <RowSkeleton />
              </View>
            ) : (
            <EmptyState
              icon={tab === "pending" ? "knock" : "inbox"}
              title={{ pending: copy.door.nobodyWaiting, approved: copy.door.nobodyInYet, rejected: copy.door.youTurnedNobodyAway }[tab]}
              message={
                {
                  pending: copy.door.whenSomeoneKnocksThey,
                  approved: copy.door.whoeverYouLetIn,
                  rejected: copy.door.changedYourMindAbout,
                }[tab]
              }
            />
            )
          }
        />
      </Screen>
    </View>
  );
}
