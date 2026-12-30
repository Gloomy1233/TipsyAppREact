import React from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfile, useFriendshipWith, useSendFriendRequest, useRespondFriendRequest } from "@/hooks/useSocial";
import { useHostedEvents } from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { goBack } from "@/utils/goBack";
import { deriveEventState } from "@/utils/eventState";
import { EventRow } from "@/components/events/EventRow";
import { ProfileCover, StatRow, Traits } from "@/components/social/ProfileParts";
import {
  AppText,
  Avatar,
  Badge,
  Button,
  EmptyState,
  IconButton,
  LoadError,
  NotAvailable,
  RowSkeleton,
  Skeleton,
  useToast,
} from "@/components/ui";

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const myId = useMyUserId();

  const { profile, loading, error, retry } = useProfile(id);
  const hosted = useHostedEvents(id);
  const friendship = useFriendshipWith(id);
  const sendFriendRequest = useSendFriendRequest();
  const respondFriend = useRespondFriendRequest();
  const openDm = useOpenDm();
  const befriend = useAction(
    async () => {
      if (friendship.status === "incoming" && friendship.friendship) {
        await respondFriend.mutateAsync({ id: friendship.friendship.id, accept: true });
        toast.show("success", "You're now friends");
      } else if (id) {
        await sendFriendRequest.mutateAsync(id);
        toast.show("success", "Friend request sent");
      }
    },
    { title: "That didn't go through" },
  );
  const report = useAction(
    async () => {
      if (!myId || !id) return;
      await getApi().submitReport(myId, "user", id, "other", null);
      toast.show("info", "Report sent", "Thanks for keeping Tipsy safe.");
    },
    { title: "Couldn't send the report" },
  );

  if (loading && !profile) {
    return (
      <View className="flex-1 bg-app px-5" style={{ paddingTop: insets.top + 120 }}>
        <Skeleton className="h-24 w-24 rounded-full" />
        <Skeleton className="mt-4 h-7 w-1/2" />
        <Skeleton className="mt-5 h-20 w-full" />
      </View>
    );
  }
  if (!profile) {
    return (
      <NotAvailable
        title="Nobody here"
        message="This profile was removed, or the link is wrong."
        error={error}
        onRetry={retry}
      />
    );
  }

  const isMe = myId === id;
  const upcomingHosted = (hosted.data ?? []).filter((e) => {
    const s = deriveEventState(e);
    return s !== "ended" && s !== "cancelled";
  });

  const friendButton = () => {
    if (isMe) return null;
    switch (friendship.status) {
      case "friends":
        return (
          <Button
            title="Friends"
            variant="secondary"
            size="sm"
            icon="check"
            disabled
            isStatus
          />
        );
      case "requested":
        return (
          <Button
            title="Requested"
            variant="secondary"
            size="sm"
            icon="clock"
            disabled
            isStatus
          />
        );
      case "incoming":
        return (
          <Button
            title="Accept request"
            size="sm"
            loading={befriend.busy}
            onPress={() => befriend.run()}
          />
        );
      default:
        // They said no to requests: a button would only be refused.
        if (!profile.settings.allowFriendRequests) return null;
        return (
          <Button
            title="Add friend"
            size="sm"
            icon="addPerson"
            loading={befriend.busy}
            onPress={() => befriend.run()}
          />
        );
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-app"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 60 }}
    >
      <ProfileCover url={profile.coverUrl}>
        <IconButton icon="back" label="Back" look="glass" onPress={goBack} />
        {!isMe && (
          <IconButton
            icon="flag"
            label="Report"
            look="glass"
            loading={report.busy}
            onPress={() => report.run()}
          />
        )}
      </ProfileCover>

      <View className="-mt-12 px-5">
        <View className="flex-row items-end justify-between">
          <Avatar
            uri={profile.avatarUrl}
            name={profile.displayName}
            size="hero"
            verified={profile.isVerified}
          />
          <View className="flex-row gap-2 pb-1">
            {friendButton()}
            {!isMe && (
              <IconButton
                icon="chats"
                label="Message"
                loading={openDm.busy}
                onPress={() => openDm.run(profile.id)}
              />
            )}
          </View>
        </View>

        <View className="mt-3 flex-row items-center gap-2">
          <AppText variant="title">{profile.displayName}</AppText>
          {profile.stats.hosted > 4 && <Badge label="Top host" tone="accent" />}
        </View>
        <AppText variant="caption">
          @{profile.handle}
          {profile.age ? `, ${profile.age}` : ""}
        </AppText>
        {profile.bio ? (
          <AppText variant="body" className="mt-2">
            {profile.bio}
          </AppText>
        ) : null}

        <Traits profile={profile} />

        <StatRow
          stats={[
            { label: "Hosted", value: profile.stats.hosted },
            { label: "Attended", value: profile.stats.attended },
            { label: "Followers", value: profile.stats.followers },
            { label: "Rating", value: profile.stats.rating > 0 ? profile.stats.rating.toFixed(1) : "None" },
          ]}
        />

        {/* Upcoming hosted events */}
        <View className="mt-7">
          <AppText variant="heading" className="mb-3">
            {isMe ? "Your upcoming events" : `Hosting next`}
          </AppText>
          {hosted.error && !hosted.data ? (
            <LoadError error={hosted.error} onRetry={hosted.refetch} />
          ) : hosted.isLoading ? (
            <RowSkeleton />
          ) : upcomingHosted.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="Nothing scheduled"
              message={
                isMe
                  ? "Time to plan the next one."
                  : `${profile.displayName.split(" ")[0]} hasn't announced the next party yet.`
              }
            />
          ) : (
            <View className="gap-3">
              {upcomingHosted.map((e) => (
                <EventRow key={e.id} event={e} />
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
