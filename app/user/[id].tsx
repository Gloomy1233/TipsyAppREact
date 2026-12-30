import React from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AtSign,
  Check,
  ChevronLeft,
  Clock4,
  Flag,
  MessageCircle,
  Music2,
  UserPlus,
} from "lucide-react-native";
import { useProfile, useFriendshipWith, useSendFriendRequest, useRespondFriendRequest } from "@/hooks/useSocial";
import { useHostedEvents } from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { goBack } from "@/utils/goBack";
import { useTheme } from "@/theme/ThemeProvider";
import { compactNumber } from "@/utils/format";
import { deriveEventState } from "@/utils/eventState";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { EventRow } from "@/components/events/EventRow";
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Chip,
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
  const { palette } = useTheme();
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
        toast.show("success", "You're now friends 🎉");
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
            icon={<Check size={14} color={palette.success} />}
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
            icon={<Clock4 size={14} color={palette.inkDim} />}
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
            icon={<UserPlus size={14} color="#FFF" />}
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
      {/* Cover */}
      <View style={{ height: 190 + insets.top }}>
        {safeMediaUrl(profile.coverUrl) ? (
          <Image
            source={{ uri: safeMediaUrl(profile.coverUrl)! }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        ) : (
          <LinearGradient
            colors={palette.gradientNight}
            style={{ width: "100%", height: "100%" }}
          />
        )}
        <LinearGradient
          colors={["rgba(5,5,15,0.3)", "transparent", palette.app]}
          locations={[0, 0.5, 1]}
          className="absolute inset-0"
        />
        <View
          className="absolute left-5 right-5 flex-row items-center justify-between"
          style={{ top: insets.top + 6 }}
        >
          <IconButton
            glass
            onPress={goBack}
          >
            <ChevronLeft size={22} color="#FFF" />
          </IconButton>
          {!isMe && (
            <IconButton
              glass
              accessibilityLabel="Report"
              onPress={() => report.run()}
            >
              <Flag size={18} color="#FFF" />
            </IconButton>
          )}
        </View>
      </View>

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
                accessibilityLabel="Message"
                disabled={openDm.busy}
                onPress={() => openDm.run(profile.id)}
              >
                <MessageCircle size={18} color={palette.brand} />
              </IconButton>
            )}
          </View>
        </View>

        <View className="mt-3 flex-row items-center gap-2">
          <AppText variant="title">{profile.displayName}</AppText>
          {profile.stats.hosted > 4 && <Badge label="Top host" tone="accent" />}
        </View>
        <AppText variant="caption">
          @{profile.handle}
          {profile.age ? ` · ${profile.age}` : ""}
        </AppText>
        {profile.bio ? (
          <AppText variant="body" className="mt-2">
            {profile.bio}
          </AppText>
        ) : null}

        {(profile.socialLinks.instagram || profile.socialLinks.spotify || profile.socialLinks.tiktok) && (
          <View className="mt-3 flex-row flex-wrap gap-2">
            {profile.socialLinks.instagram && (
              <Chip
                label={`@${profile.socialLinks.instagram}`}
                size="sm"
                icon={<AtSign size={12} color={palette.accent} />}
              />
            )}
            {profile.socialLinks.tiktok && (
              <Chip label={`tiktok/${profile.socialLinks.tiktok}`} size="sm" />
            )}
            {profile.socialLinks.spotify && (
              <Chip
                label="Spotify"
                size="sm"
                icon={<Music2 size={12} color={palette.success} />}
              />
            )}
          </View>
        )}

        {/* Stats */}
        <View className="mt-5 flex-row rounded-lg border border-line bg-surface py-4">
          {[
            { label: "Hosted", value: compactNumber(profile.stats.hosted) },
            { label: "Attended", value: compactNumber(profile.stats.attended) },
            { label: "Followers", value: compactNumber(profile.stats.followers) },
            {
              label: "Rating",
              value:
                profile.stats.rating > 0
                  ? `${profile.stats.rating.toFixed(1)} ★`
                  : "—",
            },
          ].map((s, i) => (
            <View
              key={s.label}
              className={`flex-1 items-center gap-0.5 ${i > 0 ? "border-l border-line" : ""}`}
            >
              <AppText variant="subheading">{s.value}</AppText>
              <AppText variant="micro">{s.label}</AppText>
            </View>
          ))}
        </View>

        {/* Interests */}
        {profile.interests.length > 0 && (
          <View className="mt-5">
            <AppText variant="label" className="mb-2.5">
              Into
            </AppText>
            <View className="flex-row flex-wrap gap-2">
              {profile.interests.map((i) => (
                <Chip key={i} label={i} size="sm" />
              ))}
            </View>
          </View>
        )}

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
              emoji="🗓️"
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
