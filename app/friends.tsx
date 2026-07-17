import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, MessageCircle, Search, X } from "lucide-react-native";
import { useFriendships, useRespondFriendRequest, useRemoveFriend } from "@/hooks/useSocial";
import { useEnsureDm } from "@/hooks/useChats";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { UserRow } from "@/components/social/UserRow";
import {
  AnimatedPressable,
  AppText,
  Button,
  EmptyState,
  Header,
  SegmentedControl,
  useToast,
} from "@/components/ui";

export default function Friends() {
  const router = useRouter();
  const myId = useMyUserId();
  const { palette } = useTheme();
  const toast = useToast();
  const { accepted, incoming, outgoing } = useFriendships();
  const respond = useRespondFriendRequest();
  const removeFriend = useRemoveFriend();
  const ensureDm = useEnsureDm();
  const [tab, setTab] = useState<"friends" | "requests">("friends");

  const otherOf = (userIds: [string, string]) =>
    userIds.find((u) => u !== myId)!;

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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-16"
      >
        {tab === "friends" ? (
          accepted.length === 0 ? (
            <EmptyState
              emoji="👯"
              title="No friends yet"
              message="Friends see each other's plans and get priority at parties."
              actionTitle="Find people"
              onAction={() => router.push("/search")}
            />
          ) : (
            accepted.map((f) => {
              const otherId = otherOf(f.userIds);
              const other = f.users[otherId];
              return (
                <UserRow
                  key={f.id}
                  userId={otherId}
                  name={other?.displayName ?? "User"}
                  handle={other?.handle}
                  avatarUrl={other?.avatarUrl ?? null}
                  right={
                    <View className="flex-row items-center gap-2">
                      <AnimatedPressable
                        onPress={async () => {
                          try {
                            const chatId = await ensureDm.mutateAsync(otherId);
                            router.push(`/chat/${chatId}`);
                          } catch (e) {
                            toast.show(
                              "error",
                              "Couldn't open chat",
                              (e as Error).message,
                            );
                          }
                        }}
                        className="h-9 w-9 items-center justify-center rounded-full border border-line bg-surface"
                      >
                        <MessageCircle size={16} color={palette.brand} />
                      </AnimatedPressable>
                      <AnimatedPressable
                        onPress={() =>
                          removeFriend.mutate(f.id, {
                            onSuccess: () => toast.show("info", "Friend removed"),
                          })
                        }
                        className="rounded-full border border-line bg-surface px-3 py-1.5"
                      >
                        <AppText variant="micro" className="text-ink-dim">
                          Remove
                        </AppText>
                      </AnimatedPressable>
                    </View>
                  }
                />
              );
            })
          )
        ) : (
          <>
            {incoming.length > 0 && (
              <>
                <AppText variant="label" className="mb-2 mt-1">
                  Incoming
                </AppText>
                {incoming.map((f) => {
                  const otherId = otherOf(f.userIds);
                  const other = f.users[otherId];
                  return (
                    <UserRow
                      key={f.id}
                      userId={otherId}
                      name={other?.displayName ?? "User"}
                      handle={other?.handle}
                      avatarUrl={other?.avatarUrl ?? null}
                      right={
                        <View className="flex-row gap-2">
                          <AnimatedPressable
                            haptic="success"
                            onPress={() =>
                              respond.mutate(
                                { id: f.id, accept: true },
                                {
                                  onSuccess: () =>
                                    toast.show("success", "Friend added 🎉"),
                                },
                              )
                            }
                            className="h-9 w-9 items-center justify-center rounded-full bg-success"
                          >
                            <Check size={16} color="#FFF" strokeWidth={3} />
                          </AnimatedPressable>
                          <AnimatedPressable
                            onPress={() =>
                              respond.mutate({ id: f.id, accept: false })
                            }
                            className="h-9 w-9 items-center justify-center rounded-full border border-line bg-surface"
                          >
                            <X size={16} color={palette.inkDim} />
                          </AnimatedPressable>
                        </View>
                      }
                    />
                  );
                })}
              </>
            )}
            {outgoing.length > 0 && (
              <>
                <AppText variant="label" className="mb-2 mt-5">
                  Sent
                </AppText>
                {outgoing.map((f) => {
                  const otherId = otherOf(f.userIds);
                  const other = f.users[otherId];
                  return (
                    <UserRow
                      key={f.id}
                      userId={otherId}
                      name={other?.displayName ?? "User"}
                      handle={other?.handle}
                      avatarUrl={other?.avatarUrl ?? null}
                      subtitle="Pending…"
                    />
                  );
                })}
              </>
            )}
            {incoming.length === 0 && outgoing.length === 0 && (
              <EmptyState
                emoji="📮"
                title="No pending requests"
                message="Friend requests you send and receive show up here."
              />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
