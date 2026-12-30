import React from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import {
  AppText,
  Avatar,
  Button,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useBlock, useBlocked } from "@/hooks/useSocial";
import type { BlockedPerson } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { copy } from "@/copy";

function Row({ person }: { person: BlockedPerson }) {
  const toast = useToast();
  const block = useBlock();
  const unblock = useAction(
    async () => {
      await block.mutateAsync({ id: person.userId, block: false });
      toast.show("info", copy.blocked.isUnblocked(person.displayName), copy.blocked.youArentFriendsAgain);
    },
    { title: copy.blocked.couldntUnblockThem },
  );
  return (
    <View className="flex-row items-center gap-3 px-5 py-2.5">
      <Avatar uri={person.avatarUrl} name={person.displayName} size="md" />
      <View className="flex-1">
        <AppText variant="bodySemibold">{person.displayName}</AppText>
        <AppText variant="caption">{copy.blocked.blocked(fromNow(person.blockedAt))}</AppText>
      </View>
      <Button
        title={copy.blocked.unblock}
        size="sm"
        variant="secondary"
        accessibilityLabel={copy.blocked.unblockName(person.displayName)}
        loading={unblock.busy}
        onPress={() => unblock.run()}
      />
    </View>
  );
}

export default function Blocked() {
  const { blocked, loading, error, retry } = useBlocked();
  return (
    <View className="flex-1 bg-app">
      <Header title={copy.blocked.blockedPeople} />
      <FlashList
        data={blocked}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(p) => p.userId}
        renderItem={({ item }) => <Row person={item} />}
        ListHeaderComponent={
          blocked.length > 0 ? (
            <AppText variant="caption" className="px-5 pb-3">
              {copy.blocked.youDontSeeEach}
            </AppText>
          ) : null
        }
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
              icon="hide"
              title={copy.blocked.nobodyBlocked}
              message={copy.blocked.ifSomeoneBothersYou}
            />
          )
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      />
    </View>
  );
}
