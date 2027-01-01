import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { UserRow } from "@/components/social/UserRow";
import {
  Button,
  EmptyState,
  Header,
  IconButton,
  LoadError,
  RowSkeleton,
  SectionHeading,
  PageTabs,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useFriendships, useRemoveFriend, useRespondFriendRequest } from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import type { Friendship } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { copy } from "@/copy";

type Kind = "friend" | "incoming" | "outgoing";
type Row = { type: "heading"; key: string; title: string } | { type: Kind; key: string; friendship: Friendship };

const rowsOf = (type: Kind, list: Friendship[]): Row[] =>
  list.map((friendship) => ({ type, key: friendship.id, friendship }));

function FriendRow({ type, friendship }: { type: Kind; friendship: Friendship }) {
  const toast = useToast();
  const myId = useMyUserId();
  const respond = useRespondFriendRequest();
  const end = useRemoveFriend();
  const openDm = useOpenDm();
  const otherId = friendship.userIds.find((u) => u !== myId)!;
  const other = friendship.users[otherId];
  const name = other?.displayName ?? copy.friends.someone;
  const first = name.split(" ")[0];

  const answer = useAction(
    async (accept: boolean) => {
      await respond.mutateAsync({ id: friendship.id, accept });
      if (accept) toast.show("success", copy.friends.youAndAreFriends(first));
    },
    { title: copy.friends.couldntAnswer },
  );
  const withdraw = useAction(() => end.mutateAsync(friendship.id), { title: copy.friends.couldntTakeItBack });

  return (
    <UserRow
      userId={otherId}
      name={name}
      handle={other?.handle}
      avatarUrl={other?.avatarUrl ?? null}
      subtitle={type === "friend" ? undefined : copy.friends.asked(fromNow(friendship.createdAt))}
      right={
        type === "friend" ? (
          <IconButton
            icon="chats"
            label={copy.friends.message(first)}
            loading={openDm.busy}
            onPress={() => openDm.run(otherId)}
          />
        ) : type === "incoming" ? (
          <View className="flex-row gap-2">
            <Button
              title={copy.common.beFriends}
              accessibilityLabel={copy.friends.beFriendsWith(first)}
              variant="success"
              size="sm"
              haptic="success"
              loading={answer.busy}
              onPress={() => answer.run(true)}
            />
            <IconButton
              icon="close"
              label={copy.friends.sayNoTo(first)}
              size={40}
              disabled={answer.busy}
              onPress={() => answer.run(false)}
            />
          </View>
        ) : (
          <Button
            title={copy.friends.takeBack}
            accessibilityLabel={copy.friends.takeBackYourRequest(first)}
            variant="secondary"
            size="sm"
            loading={withdraw.busy}
            onPress={() => withdraw.run()}
          />
        )
      }
    />
  );
}

export default function Friends() {
  const router = useRouter();
  const { accepted, incoming, outgoing, loading, error, retry } = useFriendships();
  const [chosen, setTab] = useState<"friends" | "requests" | null>(null);
  // Someone waiting for an answer comes first, until you choose.
  const tab = chosen ?? (incoming.length > 0 ? "requests" : "friends");

  const rows: Row[] =
    tab === "friends"
      ? rowsOf("friend", accepted)
      : [
          ...(incoming.length ? [{ type: "heading", key: "in", title: copy.friends.wantToBeFriends } as const] : []),
          ...rowsOf("incoming", incoming),
          ...(outgoing.length ? [{ type: "heading", key: "out", title: copy.friends.youAsked } as const] : []),
          ...rowsOf("outgoing", outgoing),
        ];

  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.common.friends}
        right={<IconButton icon="search" label={copy.friends.findPeople} onPress={() => router.push("/search")} />}
      />
      <View className="px-5 pb-2">
        <PageTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "friends", label: accepted.length ? copy.friends.friends(accepted.length) : copy.common.friends, icon: "people" },
            { value: "requests", label: incoming.length ? copy.friends.asking(incoming.length) : copy.friends.requests, icon: "addPerson" },
          ]}
        />
      </View>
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
              <FriendRow type={item.type} friendship={item.friendship} />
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
          ) : tab === "friends" ? (
            <EmptyState
              icon="people"
              title={copy.friends.noFriendsHereYet}
              message={copy.friends.addThePeopleYou}
              actionTitle={copy.friends.findPeople}
              onAction={() => router.push("/search")}
            />
          ) : (
            <EmptyState icon="mail" title={copy.friends.nobodyWaiting} message={copy.friends.friendRequestsYoursAnd} />
          )
        }
      />
    </View>
  );
}
