import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { Check, MessageCircle, ShieldBan, X } from "lucide-react-native";
import type { EventRequest, TipsyEvent } from "@/types/models";
import {
  useEvent,
  useEventRequests,
  useRespondToRequest,
} from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { deriveEventState, isEventHost, placesLeft } from "@/utils/eventState";
import { pluralize } from "@/utils/format";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { fromNow } from "@/utils/datetime";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Header,
  LoadError,
  NotAvailable,
  RowSkeleton,
  Screen,
  SegmentedControl,
  Sheet,
  useToast,
} from "@/components/ui";

/** What the host should know before letting someone in. */
function ageNote(age: number | null, minAge: number | null): string | null {
  if (age === null) return minAge ? "Age not given" : null;
  return minAge && age < minAge ? `Under ${minAge}` : null;
}

function RequestCard({ request, event }: { request: EventRequest; event: TipsyEvent | null }) {
  const router = useRouter();
  const { palette } = useTheme();
  const toast = useToast();
  const respond = useRespondToRequest();
  const openDm = useOpenDm();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const people = 1 + request.plusOnes;
  const fits = !event || people <= placesLeft(event);
  const over = !!event && ["ended", "cancelled"].includes(deriveEventState(event));
  const warning = ageNote(request.user.age, event?.minAge ?? null);

  const answer = useAction(
    async (decision: "approved" | "rejected" | "blocked") => {
      await respond.mutateAsync({ requestId: request.id, decision });
      setConfirmRemove(false);
      if (decision === "approved") toast.show("success", `${request.user.displayName} is in 🎊`);
      else if (request.status === "approved")
        toast.show("info", `${request.user.displayName} is off the list`);
      else if (decision === "blocked") toast.show("info", "They can't ask again for this party");
    },
    { title: "That didn't go through" },
  );
  const act = answer.run;
  const message = () => openDm.run(request.userId);

  return (
    <Card className="mb-3 gap-3 p-4">
      <AnimatedPressable
        className="flex-row items-center gap-3"
        onPress={() => router.push(`/user/${request.userId}`)}
      >
        <Avatar
          uri={request.user.avatarUrl}
          name={request.user.displayName}
          size="lg"
        />
        <View className="flex-1">
          <AppText variant="bodySemibold">{request.user.displayName}</AppText>
          <AppText variant="micro">
            @{request.user.handle}
            {request.user.age ? ` · ${request.user.age}` : ""} ·{" "}
            {request.user.attended} parties attended
          </AppText>
          <AppText variant="micro" className="mt-0.5">
            {fromNow(request.createdAt)}
            {request.plusOnes > 0 ? ` · brings +${request.plusOnes}` : ""}
          </AppText>
          {warning && (
            <AppText variant="micro" className="mt-0.5 text-warning font-sans-semibold">
              {warning}
            </AppText>
          )}
        </View>
        {request.status !== "pending" && (
          <Badge
            label={
              { approved: "In", rejected: "Passed", blocked: "Blocked", cancelled: "Withdrawn", pending: "" }[
                request.status
              ]
            }
            tone={
              request.status === "approved"
                ? "success"
                : request.status === "blocked"
                  ? "danger"
                  : "neutral"
            }
          />
        )}
      </AnimatedPressable>

      {request.message ? (
        <View className="rounded-md bg-sunken px-3.5 py-2.5">
          <AppText variant="body" className="text-ink-dim">
            “{request.message}”
          </AppText>
        </View>
      ) : null}

      {request.status === "pending" && !fits && (
        <AppText variant="caption" className="text-warning">
          {`${pluralize(people, "person", "people")} won't fit: ${pluralize(placesLeft(event!), "place")} left.`}
        </AppText>
      )}

      {request.status === "pending" && !over && (
        <View className="flex-row gap-2">
          <AnimatedPressable
            accessibilityRole="button"
            disabled={answer.busy || !fits}
            onPress={() => act("approved")}
            haptic="success"
            className="h-11 flex-[2] flex-row items-center justify-center gap-1.5 rounded-full bg-success"
          >
            <Check size={16} color="#FFF" strokeWidth={3} />
            <AppText variant="bodySemibold" className="text-white">
              Approve
            </AppText>
          </AnimatedPressable>
          <AnimatedPressable
            accessibilityRole="button"
            disabled={answer.busy}
            onPress={() => act("rejected")}
            haptic="light"
            className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-line bg-surface"
          >
            <X size={16} color={palette.inkDim} />
            <AppText variant="bodyMedium" className="text-ink-dim">
              Pass
            </AppText>
          </AnimatedPressable>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Message"
            onPress={message}
            haptic="light"
            className="h-11 w-11 items-center justify-center rounded-full border border-line bg-surface"
          >
            <MessageCircle size={17} color={palette.brand} />
          </AnimatedPressable>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Block from this party"
            disabled={answer.busy}
            onPress={() => act("blocked")}
            haptic="light"
            className="h-11 w-11 items-center justify-center rounded-full border border-danger/30 bg-danger-soft"
          >
            <ShieldBan size={17} color={palette.danger} />
          </AnimatedPressable>
        </View>
      )}

      {request.status === "approved" && !over && (
        <View className="flex-row gap-2">
          <Button title="Message" variant="secondary" size="sm" className="flex-1" onPress={message} />
          <Button
            title="Remove"
            variant="ghost"
            size="sm"
            className="flex-1"
            onPress={() => setConfirmRemove(true)}
          />
        </View>
      )}

      <Sheet visible={confirmRemove} onClose={() => setConfirmRemove(false)}>
        <AppText variant="heading" className="mb-2">
          Take {request.user.displayName} off the list?
        </AppText>
        <AppText variant="caption" className="mb-6">
          They lose the chat and the address, get a message about it, and can&apos;t ask again. If
          they already read the address, they still know it.
        </AppText>
        <View className="gap-3">
          <Button
            title="Remove from the party"
            variant="danger"
            size="lg"
            fullWidth
            loading={answer.busy}
            onPress={() => act("blocked")}
          />
          <Button
            title="Keep them in"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => setConfirmRemove(false)}
          />
        </View>
      </Sheet>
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
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  if (!eventLoading && !isHost) {
    return (
      <NotAvailable
        title="Host only"
        message="Only the people running this party can see who asked."
        error={eventError}
        onRetry={retryEvent}
      />
    );
  }

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Join requests"
        subtitle={
          event
            ? `${event.title} · ${event.counts.approved} in, ${pluralize(placesLeft(event), "place")} left`
            : undefined
        }
      />
      <Screen safeTop={false} padded={false}>
        <View className="px-5 pb-3">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: "pending", label: `Waiting (${pendingCount})` },
              { value: "approved", label: "In" },
              { value: "rejected", label: "Passed" },
            ]}
          />
        </View>
        <FlashList
          data={filtered}
          keyExtractor={(r) => r.id}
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
              emoji={tab === "pending" ? "📭" : "🗂️"}
              title={
                tab === "pending" ? "No requests waiting" : "Nothing here yet"
              }
              message={
                tab === "pending"
                  ? "New requests appear here in realtime."
                  : undefined
              }
            />
            )
          }
        />
      </Screen>
    </View>
  );
}
