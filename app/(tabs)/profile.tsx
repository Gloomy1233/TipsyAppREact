import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Icon } from "@/components/icons/Icon";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { useAttendingEvents, useHostedEvents } from "@/hooks/useEvents";
import { useFriendships } from "@/hooks/useSocial";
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
  ListRow,
  LoadError,
  RowSkeleton,
  SegmentedControl,
} from "@/components/ui";

export default function Profile() {
  const router = useRouter();
  const me = useMyProfile();
  const userId = useMyUserId();
  const hosted = useHostedEvents(userId ?? undefined);
  const attending = useAttendingEvents(userId ?? undefined);
  const { accepted, incoming } = useFriendships();
  const [tab, setTab] = useState<"hosting" | "attending">("hosting");

  const hostedActive = useMemo(
    () =>
      (hosted.data ?? []).filter((e) => {
        const s = deriveEventState(e);
        return s !== "ended" && s !== "cancelled";
      }),
    [hosted.data],
  );
  const hostedPast = useMemo(
    () =>
      (hosted.data ?? []).filter((e) => {
        const s = deriveEventState(e);
        return s === "ended" || s === "cancelled";
      }),
    [hosted.data],
  );

  const shown = tab === "hosting" ? hosted : attending;

  if (!me) return <View className="flex-1 bg-app" />;

  return (
    <ScrollView
      className="flex-1 bg-app"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 130 }}
    >
      <ProfileCover url={me.coverUrl}>
        <IconButton
          icon="numbers"
          label="Host dashboard"
          look="glass"
          onPress={() => router.push("/dashboard")}
        />
        <IconButton icon="settings" label="Settings" look="glass" onPress={() => router.push("/settings")} />
      </ProfileCover>

      {/* Identity */}
      <View className="-mt-14 px-5">
        <View className="flex-row items-end justify-between">
          <Avatar
            uri={me.avatarUrl}
            name={me.displayName}
            size="hero"
            verified={me.isVerified}
          />
          <View className="flex-row gap-2 pb-2">
            <Button
              title="Edit profile"
              variant="secondary"
              size="sm"
              onPress={() => router.push("/edit-profile")}
            />
          </View>
        </View>

        <View className="mt-3 flex-row items-center gap-2">
          <AppText variant="title">{me.displayName}</AppText>
          {me.role !== "guest" && (
            <Badge label={me.role === "both" ? "Host & Guest" : "Host"} tone="brand" />
          )}
        </View>
        <AppText variant="caption">@{me.handle}</AppText>
        {me.bio ? (
          <AppText variant="body" className="mt-2">
            {me.bio}
          </AppText>
        ) : null}

        <Traits profile={me} />

        <StatRow
          stats={[
            { label: "Hosted", value: me.stats.hosted },
            { label: "Attended", value: me.stats.attended },
            { label: "Friends", value: accepted.length },
            { label: "Rating", value: me.stats.rating > 0 ? me.stats.rating.toFixed(1) : "None" },
          ]}
        />

        <ListRow
          icon="addPerson"
          title="Friends"
          className="px-0"
          right={incoming.length > 0 ? <Badge label={`${incoming.length} new`} tone="accent" /> : undefined}
          chevron
          onPress={() => router.push("/friends")}
        />

        {/* Events */}
        <View className="mt-5">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: "hosting", label: "Hosting" },
              { value: "attending", label: "Attending" },
            ]}
          />
          <View className="mt-4 gap-3">
            {shown.error && !shown.data ? (
              <LoadError error={shown.error} onRetry={shown.refetch} />
            ) : shown.isLoading ? (
              <>
                <RowSkeleton />
                <RowSkeleton />
              </>
            ) : tab === "hosting" ? (
              hostedActive.length === 0 && hostedPast.length === 0 ? (
                <EmptyState
                  icon="door"
                  title="Nothing hosted yet"
                  message="Your first party is one tap away."
                  actionTitle="Create an event"
                  onAction={() => router.push("/event/new")}
                />
              ) : (
                <>
                  {hostedActive.map((e) => (
                    <EventRow key={e.id} event={e} />
                  ))}
                  {hostedPast.length > 0 && (
                    <>
                      <AppText variant="label" className="mt-3">
                        Past
                      </AppText>
                      {hostedPast.map((e) => (
                        <EventRow key={e.id} event={e} />
                      ))}
                    </>
                  )}
                </>
              )
            ) : (attending.data ?? []).length === 0 ? (
              <EmptyState
                icon="ticket"
                title="No plans yet"
                message="Request a spot at a party and it will show up here."
                actionTitle="Explore parties"
                onAction={() => router.push("/(tabs)/explore")}
              />
            ) : (
              (attending.data ?? []).map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  right={<Icon name="calendar" size={20} />}
                />
              ))
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
