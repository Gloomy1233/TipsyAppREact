import React, { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  CalendarPlus,
  Inbox,
  Radio,
  Star,
  TrendingUp,
  Users,
} from "lucide-react-native";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { useHostedEvents } from "@/hooks/useEvents";
import { useTheme } from "@/theme/ThemeProvider";
import { deriveEventState } from "@/utils/eventState";
import { compactNumber } from "@/utils/format";
import { EventRow } from "@/components/events/EventRow";
import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
} from "@/components/ui";

export default function HostDashboard() {
  const router = useRouter();
  const { palette } = useTheme();
  const me = useMyProfile();
  const userId = useMyUserId();
  const hosted = useHostedEvents(userId ?? undefined);

  const events = useMemo(() => hosted.data ?? [], [hosted.data]);
  const live = useMemo(
    () => events.filter((e) => deriveEventState(e) === "live"),
    [events],
  );
  const upcoming = useMemo(
    () =>
      events.filter((e) =>
        ["upcoming", "startingSoon", "full"].includes(deriveEventState(e)),
      ),
    [events],
  );
  // Past parties can still hold unanswered requests. Nobody is waiting for those.
  const totalPending = [...live, ...upcoming].reduce((s, e) => s + e.counts.pending, 0);
  // The host is on their own list.
  const totalGuests = events.reduce((s, e) => s + Math.max(0, e.counts.approved - 1), 0);

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Host dashboard"
        subtitle={me ? `@${me.handle}` : undefined}
        right={
          <Button
            title="New event"
            size="sm"
            icon={<CalendarPlus size={14} color="#FFF" />}
            onPress={() => router.push("/event/new")}
          />
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-5 px-5 pb-20 pt-2"
      >
        {/* KPI cards */}
        <View className="flex-row gap-3">
          <Card className="flex-1 gap-1 p-4">
            <Users size={18} color={palette.brand} />
            <AppText variant="title">{compactNumber(totalGuests)}</AppText>
            <AppText variant="micro">Guests let in</AppText>
          </Card>
          <Card className="flex-1 gap-1 p-4">
            <Inbox size={18} color={palette.warning} />
            <AppText variant="title">{totalPending}</AppText>
            <AppText variant="micro">Pending requests</AppText>
          </Card>
          <Card className="flex-1 gap-1 p-4">
            <Star size={18} color={palette.accent} />
            <AppText variant="title">
              {me && me.stats.rating > 0 ? me.stats.rating.toFixed(1) : "—"}
            </AppText>
            <AppText variant="micro">
              {me?.stats.ratingCount ?? 0} ratings
            </AppText>
          </Card>
        </View>

        {/* Live now */}
        {live.length > 0 && (
          <View>
            <View className="mb-3 flex-row items-center gap-2">
              <Radio size={16} color={palette.live} />
              <AppText variant="heading">Live right now</AppText>
            </View>
            <View className="gap-3">
              {live.map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  right={<Badge label="Manage" tone="live" />}
                />
              ))}
            </View>
          </View>
        )}

        {/* Upcoming with pending requests surfaced */}
        <View>
          <View className="mb-3 flex-row items-center gap-2">
            <TrendingUp size={16} color={palette.brand} />
            <AppText variant="heading">Upcoming</AppText>
          </View>
          {hosted.error && !hosted.data ? (
            <LoadError error={hosted.error} onRetry={hosted.refetch} />
          ) : hosted.isLoading ? (
            <>
              <RowSkeleton />
              <RowSkeleton />
            </>
          ) : upcoming.length === 0 ? (
            <EmptyState
              emoji="🗓️"
              title="Nothing on the calendar"
              message="Your next legendary night starts with one tap."
              actionTitle="Create an event"
              onAction={() => router.push("/event/new")}
            />
          ) : (
            <View className="gap-3">
              {upcoming.map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  right={
                    e.counts.pending > 0 ? (
                      <Badge label={`${e.counts.pending} waiting`} tone="warning" />
                    ) : undefined
                  }
                />
              ))}
            </View>
          )}
        </View>

        {/* Host tips */}
        <Card className="gap-2.5 p-4">
          <AppText variant="subheading">Host like a pro</AppText>
          {[
            "Answer early. Guests get the address the moment you say yes.",
            "Post an announcement when doors open. Every guest gets it.",
            "Drop a poll mid-party to read the room on music.",
          ].map((tip, i) => (
            <View key={i} className="flex-row items-start gap-2">
              <AppText variant="body" className="text-brand">
                ·
              </AppText>
              <AppText variant="caption" className="flex-1">
                {tip}
              </AppText>
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
