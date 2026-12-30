import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AtSign,
  CalendarCheck,
  Gauge,
  Music2,
  Settings,
  UserPlus,
} from "lucide-react-native";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { useAttendingEvents, useHostedEvents } from "@/hooks/useEvents";
import { useFriendships } from "@/hooks/useSocial";
import { useTheme } from "@/theme/ThemeProvider";
import { compactNumber } from "@/utils/format";
import { deriveEventState } from "@/utils/eventState";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { EventRow } from "@/components/events/EventRow";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  Button,
  Chip,
  EmptyState,
  IconButton,
  LoadError,
  RowSkeleton,
  SegmentedControl,
} from "@/components/ui";

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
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
      {/* Cover */}
      <View style={{ height: 200 + insets.top }}>
        {safeMediaUrl(me.coverUrl) ? (
          <Image
            source={{ uri: safeMediaUrl(me.coverUrl)! }}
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
          colors={["transparent", "rgba(5,5,15,0.35)", palette.app]}
          locations={[0.4, 0.75, 1]}
          className="absolute inset-0"
        />
        <View
          className="absolute right-5 flex-row gap-2"
          style={{ top: insets.top + 6 }}
        >
          <IconButton glass onPress={() => router.push("/dashboard")}>
            <Gauge size={19} color="#FFFFFF" />
          </IconButton>
          <IconButton glass onPress={() => router.push("/settings")}>
            <Settings size={19} color="#FFFFFF" />
          </IconButton>
        </View>
      </View>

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

        {/* Socials */}
        {(me.socialLinks.instagram || me.socialLinks.spotify) && (
          <View className="mt-3 flex-row gap-2">
            {me.socialLinks.instagram && (
              <Chip
                label={`@${me.socialLinks.instagram}`}
                size="sm"
                icon={<AtSign size={12} color={palette.accent} />}
              />
            )}
            {me.socialLinks.spotify && (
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
            { label: "Hosted", value: me.stats.hosted },
            { label: "Attended", value: me.stats.attended },
            { label: "Friends", value: accepted.length },
            {
              label: "Rating",
              value: me.stats.rating > 0 ? me.stats.rating.toFixed(1) : "—",
              star: me.stats.rating > 0,
            },
          ].map((s, i) => (
            <View
              key={s.label}
              className={`flex-1 items-center gap-0.5 ${i > 0 ? "border-l border-line" : ""}`}
            >
              <AppText variant="subheading">
                {typeof s.value === "number" ? compactNumber(s.value) : s.value}
                {s.star ? " ★" : ""}
              </AppText>
              <AppText variant="micro">{s.label}</AppText>
            </View>
          ))}
        </View>

        {/* Friends shortcut */}
        <AnimatedPressable
          onPress={() => router.push("/friends")}
          className="mt-3 flex-row items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3"
        >
          <UserPlus size={18} color={palette.brand} />
          <AppText variant="bodyMedium" className="flex-1">
            Friends
          </AppText>
          {incoming.length > 0 && (
            <Badge label={`${incoming.length} new`} tone="accent" />
          )}
        </AnimatedPressable>

        {/* Interests */}
        {me.interests.length > 0 && (
          <View className="mt-5">
            <AppText variant="label" className="mb-2.5">
              Into
            </AppText>
            <View className="flex-row flex-wrap gap-2">
              {me.interests.map((i) => (
                <Chip key={i} label={i} size="sm" />
              ))}
            </View>
          </View>
        )}

        {/* Events */}
        <View className="mt-7">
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
                  emoji="🎈"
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
                emoji="🎟️"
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
                  right={<CalendarCheck size={16} color={palette.success} />}
                />
              ))
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
