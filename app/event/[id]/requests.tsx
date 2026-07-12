import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { Check, MessageCircle, ShieldBan, X } from "lucide-react-native";
import type { EventRequest } from "@/types/models";
import {
  useEvent,
  useEventRequests,
  useRespondToRequest,
} from "@/hooks/useEvents";
import { useEnsureDm } from "@/hooks/useChats";
import { useTheme } from "@/theme/ThemeProvider";
import { fromNow } from "@/utils/datetime";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  Card,
  EmptyState,
  Header,
  Screen,
  SegmentedControl,
  useToast,
} from "@/components/ui";

function RequestCard({ request }: { request: EventRequest }) {
  const router = useRouter();
  const { palette } = useTheme();
  const toast = useToast();
  const respond = useRespondToRequest();
  const ensureDm = useEnsureDm();

  const act = (decision: "approved" | "rejected" | "blocked") => {
    respond.mutate(
      { requestId: request.id, decision },
      {
        onSuccess: () => {
          if (decision === "approved") {
            toast.show("success", `${request.user.displayName} is in 🎊`);
          } else if (decision === "blocked") {
            toast.show("info", "User blocked from this event");
          }
        },
      },
    );
  };

  const message = async () => {
    const chatId = await ensureDm.mutateAsync(request.userId);
    router.push(`/chat/${chatId}`);
  };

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
        </View>
        {request.status !== "pending" && (
          <Badge
            label={request.status}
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

      {request.status === "pending" && (
        <View className="flex-row gap-2">
          <AnimatedPressable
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
            onPress={message}
            haptic="light"
            className="h-11 w-11 items-center justify-center rounded-full border border-line bg-surface"
          >
            <MessageCircle size={17} color={palette.brand} />
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => act("blocked")}
            haptic="light"
            className="h-11 w-11 items-center justify-center rounded-full border border-danger/30 bg-danger-soft"
          >
            <ShieldBan size={17} color={palette.danger} />
          </AnimatedPressable>
        </View>
      )}
    </Card>
  );
}

export default function EventRequests() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { event } = useEvent(id);
  const { requests } = useEventRequests(id);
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

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Join requests"
        subtitle={event ? `${event.title} · ${pendingCount} waiting` : undefined}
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
              <RequestCard request={item} />
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40, paddingTop: 4 }}
          ListEmptyComponent={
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
          }
        />
      </Screen>
    </View>
  );
}
