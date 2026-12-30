import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useFriendships, useRemoveFriend, useRespondFriendRequest } from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import type { Friendship } from "@/types/models";
import { UserRow } from "@/components/social/UserRow";
import {
  AppText,
  Button,
  Dialog,
  EmptyState,
  Header,
  IconButton,
  LoadError,
  RowSkeleton,
  SegmentedControl,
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
  const toast = useToast();
  const myId = useMyUserId();
  const respond = useRespondFriendRequest();
  const openDm = useOpenDm();
  const answer = useAction(
    async (accept: boolean) => {
      await respond.mutateAsync({ id: friendship.id, accept });
      if (accept) toast.show("success", "Friend added");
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
            <IconButton
              icon="chats"
              label="Message"
              size={44}
              loading={openDm.busy}
              onPress={() => openDm.run(otherId)}
            />
            <Button title="Remove" variant="ghost" size="sm" onPress={() => onRemove(friendship)} />
          </View>
        ) : type === "incoming" ? (
          <View className="flex-row gap-2">
            <IconButton
              icon="close"
              label="Decline"
              size={44}
              disabled={answer.busy}
              onPress={() => answer.run(false)}
            />
            <Button
              title="Accept"
              variant="success"
              size="sm"
              haptic="success"
              loading={answer.busy}
              onPress={() => answer.run(true)}
            />
          </View>
        ) : undefined
      }
    />
  );
}

export default function Friends() {
  const router = useRouter();
  const myId = useMyUserId();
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
            icon="search"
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
            <AppText variant="heading" className="mb-1 mt-3">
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
              icon="people"
              title="No friends yet"
              message="Add the people you keep running into on the dance floor."
              actionTitle="Find people"
              onAction={() => router.push("/search")}
            />
          ) : (
            <EmptyState
              icon="mail"
              title="No pending requests"
              message="Friend requests you send and receive show up here."
            />
          )
        }
      />

      <Dialog
        visible={!!leaving}
        onClose={() => setLeaving(null)}
        icon="people"
        title={`Remove ${leavingName}?`}
        message="They don't get a message about it. You can always ask again."
        confirmTitle="Remove friend"
        onConfirm={() => remove.run()}
        loading={remove.busy}
        error={remove.error}
        closeTitle="Stay friends"
      />
    </View>
  );
}
