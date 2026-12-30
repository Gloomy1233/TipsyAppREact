import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { Check, MessageCircle, Search, X } from "lucide-react-native";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useFriendships, useRemoveFriend, useRespondFriendRequest } from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import type { Friendship } from "@/types/models";
import { UserRow } from "@/components/social/UserRow";
import {
  AnimatedPressable,
  AppText,
  Button,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
  SegmentedControl,
  Sheet,
  useToast,
} from "@/components/ui";

type Row =
  | { type: "heading"; key: string; title: string }
  | { type: "friend" | "incoming" | "outgoing"; key: string; friendship: Friendship };

const rowsOf = (type: "friend" | "incoming" | "outgoing", list: Friendship[]): Row[] =>
  list.map((friendship) => ({ type, key: friendship.id, friendship }));

function FriendRow({
  type,
  friendship,
  onRemove,
}: {
  type: "friend" | "incoming" | "outgoing";
  friendship: Friendship;
  onRemove: (friendship: Friendship) => void;
}) {
  const { palette } = useTheme();
  const toast = useToast();
  const myId = useMyUserId();
  const respond = useRespondFriendRequest();
  const openDm = useOpenDm();
  const answer = useAction(
    async (accept: boolean) => {
      await respond.mutateAsync({ id: friendship.id, accept });
      if (accept) toast.show("success", "Friend added 🎉");
    },
    { title: "Couldn't answer" },
  );
  const otherId = friendship.userIds.find((u) => u !== myId)!;
  const other = friendship.users[otherId];

  return (
    <UserRow
      userId={otherId}
      name={other?.displayName ?? "User"}
      handle={other?.handle}
      avatarUrl={other?.avatarUrl ?? null}
      subtitle={type === "outgoing" ? "Pending…" : undefined}
      right={
        type === "friend" ? (
          <View className="flex-row items-center gap-2">
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="Message"
              disabled={openDm.busy}
              onPress={() => openDm.run(otherId)}
              className="h-9 w-9 items-center justify-center rounded-full border border-line bg-surface"
            >
              <MessageCircle size={16} color={palette.brand} />
            </AnimatedPressable>
            <AnimatedPressable
              accessibilityRole="button"
              onPress={() => onRemove(friendship)}
              className="rounded-full border border-line bg-surface px-3 py-1.5"
            >
              <AppText variant="micro" className="text-ink-dim">
                Remove
              </AppText>
            </AnimatedPressable>
          </View>
        ) : type === "incoming" ? (
          <View className="flex-row gap-2">
            <AnimatedPressable
              haptic="success"
              accessibilityRole="button"
              accessibilityLabel="Accept"
              disabled={answer.busy}
              onPress={() => answer.run(true)}
              className="h-9 w-9 items-center justify-center rounded-full bg-success"
            >
              <Check size={16} color="#FFF" strokeWidth={3} />
            </AnimatedPressable>
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="Decline"
              disabled={answer.busy}
              onPress={() => answer.run(false)}
              className="h-9 w-9 items-center justify-center rounded-full border border-line bg-surface"
            >
              <X size={16} color={palette.inkDim} />
            </AnimatedPressable>
          </View>
        ) : undefined
      }
    />
  );
}

export default function Friends() {
  const router = useRouter();
  const myId = useMyUserId();
  const { palette } = useTheme();
  const toast = useToast();
  const { accepted, incoming, outgoing, loading, error, retry } = useFriendships();
  const removeFriend = useRemoveFriend();
  const [tab, setTab] = useState<"friends" | "requests">("friends");
  const [leaving, setLeaving] = useState<Friendship | null>(null);
  const remove = useAction(
    async () => {
      if (!leaving) return;
      await removeFriend.mutateAsync(leaving.id);
      setLeaving(null);
      toast.show("info", "Friend removed");
    },
    { title: "Couldn't remove them" },
  );
  const leavingName =
    Object.entries(leaving?.users ?? {}).find(([id]) => id !== myId)?.[1].displayName ?? "them";

  const rows: Row[] =
    tab === "friends"
      ? rowsOf("friend", accepted)
      : [
          ...(incoming.length ? [{ type: "heading", key: "in", title: "Incoming" } as const] : []),
          ...rowsOf("incoming", incoming),
          ...(outgoing.length ? [{ type: "heading", key: "out", title: "Sent" } as const] : []),
          ...rowsOf("outgoing", outgoing),
        ];

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Friends"
        right={
          <Button
            title="Find people"
            size="sm"
            variant="ghost"
            icon={<Search size={14} color={palette.brand} />}
            onPress={() => router.push("/search")}
          />
        }
      />
      <View className="px-5 pb-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "friends", label: `Friends (${accepted.length})` },
            {
              value: "requests",
              label: `Requests${incoming.length ? ` (${incoming.length})` : ""}`,
            },
          ]}
        />
      </View>

      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) =>
          item.type === "heading" ? (
            <AppText variant="label" className="mb-2 mt-3">
              {item.title}
            </AppText>
          ) : (
            <FriendRow type={item.type} friendship={item.friendship} onRemove={setLeaving} />
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 64 }}
        ListEmptyComponent={
          error ? (
            <LoadError error={error} onRetry={retry} />
          ) : loading ? (
            <>
              <RowSkeleton />
              <RowSkeleton />
            </>
          ) : tab === "friends" ? (
            <EmptyState
              emoji="👯"
              title="No friends yet"
              message="Add the people you keep running into on the dance floor."
              actionTitle="Find people"
              onAction={() => router.push("/search")}
            />
          ) : (
            <EmptyState
              emoji="📮"
              title="No pending requests"
              message="Friend requests you send and receive show up here."
            />
          )
        }
      />

      <Sheet visible={!!leaving} onClose={() => setLeaving(null)}>
        <AppText variant="heading" className="mb-2">
          Remove {leavingName}?
        </AppText>
        <AppText variant="caption" className="mb-6">
          They don&apos;t get a message about it. You can always ask again.
        </AppText>
        <View className="gap-3">
          <Button
            title="Remove friend"
            variant="danger"
            size="lg"
            fullWidth
            loading={remove.busy}
            onPress={() => remove.run()}
          />
          <Button
            title="Stay friends"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => setLeaving(null)}
          />
        </View>
      </Sheet>
    </View>
  );
}
