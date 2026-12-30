import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Camera,
  ChevronLeft,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  UserCheck,
} from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { FlashList } from "@shopify/flash-list";
import { useAction } from "@/hooks/useAction";
import { useEvent, useEventMembers, useMyMembership } from "@/hooks/useEvents";
import { useNow } from "@/hooks/useNow";
import { useOpenEventChat } from "@/hooks/useOpenChat";
import { useEventMedia } from "@/hooks/useSocial";
import { useSubscription } from "@/hooks/useSubscription";
import { useUploads } from "@/hooks/useUploads";
import { getApi } from "@/services/api";
import type { EventAnnouncement, EventMember, EventPoll } from "@/types/models";
import { useMyUserId } from "@/store/authStore";
import { goBack } from "@/utils/goBack";
import { ForceTheme, useTheme } from "@/theme/ThemeProvider";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { fromNow } from "@/utils/datetime";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { pickFromLibrary, captureWithCamera } from "@/hooks/useMediaPicker";
import { LiveReactionOverlay } from "@/components/events/LiveReactionOverlay";
import { PollCard } from "@/components/events/PollCard";
import { MediaGrid } from "@/components/media/MediaGrid";
import { UploadTray } from "@/components/media/UploadTray";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  LoadError,
  NotAvailable,
  SegmentedControl,
  Sheet,
  Skeleton,
  useToast,
} from "@/components/ui";

type LiveTab = "feed" | "wall" | "people";

/** The rules hold these too: firebase/firestore.rules. */
const ANNOUNCEMENT_MAX = 1000;
const QUESTION_MAX = 300;
const POLL_OPTIONS_MAX = 10;

function PersonRow({ member }: { member: EventMember }) {
  const router = useRouter();
  return (
    <AnimatedPressable
      onPress={() => router.push(`/user/${member.userId}`)}
      className="flex-row items-center gap-3 rounded-lg px-6 py-2.5"
    >
      <Avatar
        uri={member.user.avatarUrl}
        name={member.user.displayName}
        size="md"
        online={!!member.checkedInAt}
      />
      <View className="flex-1">
        <AppText variant="bodyMedium">
          {member.user.displayName}
          {member.plusOnes > 0 ? ` +${member.plusOnes}` : ""}
        </AppText>
        <AppText variant="micro">
          {member.role === "host"
            ? "Host"
            : member.role === "cohost"
              ? "Co-host"
              : member.checkedInAt
                ? "Here now"
                : "On the list"}
        </AppText>
      </View>
      {member.checkedInAt ? <Badge label="Here" tone="success" /> : null}
    </AnimatedPressable>
  );
}

/** Always dark, whatever the theme: it is used at night, over photos. */
export default function LiveEventMode() {
  return (
    <ForceTheme name="dark">
      <StatusBar style="light" />
      <LiveMode />
    </ForceTheme>
  );
}

function LiveMode() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const toast = useToast();
  const userId = useMyUserId();

  const { membership, loading: memberLoading } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const state = event && deriveEventState(event, now);
  const isHost = isEventHost(event, userId);
  // Everything below is refused to outsiders, and a refused listener is lost:
  // start them only once I'm in.
  const inside = (!!membership || isHost) && state === "live";
  const { members } = useEventMembers(id, inside);
  const wall = useEventMedia(id, inside);
  const announcements = useSubscription<EventAnnouncement[]>(
    inside ? (cb, onError) => getApi().subscribeAnnouncements(id, cb, onError) : null,
    [id],
  );
  const polls = useSubscription<EventPoll[]>(
    inside ? (cb, onError) => getApi().subscribePolls(id, cb, onError) : null,
    [id],
  );

  const [tab, setTab] = useState<LiveTab>("feed");
  const [showAnnounce, setShowAnnounce] = useState(false);
  const [announceText, setAnnounceText] = useState("");
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState("");
  const { uploads, add, retry: retryUpload, remove } = useUploads(id, () => setTab("wall"));

  const checkedIn = useMemo(() => members.filter((m) => m.checkedInAt), [members]);
  const options = [...new Set(pollOptions.split("\n").map((o) => o.trim()).filter(Boolean))];

  const openChat = useOpenEventChat();
  const share = useAction(
    async (source: "camera" | "library") => {
      const picked =
        source === "camera"
          ? await captureWithCamera({ allowVideo: true })
          : await pickFromLibrary({ allowVideo: true });
      if (picked) add(picked);
    },
    { title: "Couldn't open that" },
  );
  const checkIn = useAction(
    async () => {
      if (!userId) return;
      await getApi().checkIn(id, userId);
      toast.show("success", "Checked in 🥂", "Enjoy the night!");
    },
    { title: "Couldn't check you in" },
  );
  const announce = useAction(
    async () => {
      if (!userId) return;
      await getApi().postAnnouncement(id, userId, announceText.trim(), false);
      setAnnounceText("");
      setShowAnnounce(false);
      toast.show("success", "Announcement sent to everyone");
    },
    { title: "Couldn't send it" },
  );
  const launchPoll = useAction(
    async () => {
      if (!userId) return;
      await getApi().createPoll(id, userId, pollQuestion.trim(), options);
      setPollQuestion("");
      setPollOptions("");
      setShowPoll(false);
    },
    { title: "Couldn't start the poll" },
  );

  if ((loading || memberLoading) && !event) {
    return (
      <View className="flex-1 bg-app px-5" style={{ paddingTop: insets.top + 60 }}>
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="mt-4 h-12 w-full" />
      </View>
    );
  }
  if (!event || (!inside && !memberLoading)) {
    const [title, message] = !event
      ? ["This party isn't here", "It was removed, or it isn't open to you."]
      : state === "ended"
        ? ["That's a wrap", "The party is over. The photos are still in the album."]
        : state === "cancelled"
          ? ["This one's off", "The host cancelled the party."]
          : state !== "live"
            ? ["Not yet", "Live mode opens when the party starts."]
            : ["Guests only", "Live mode is for people on the list."];
    return <NotAvailable title={title} message={message} error={error} onRetry={retry} />;
  }

  const feed = announcements.data ?? [];
  const votes = polls.data ?? [];
  const feedError = announcements.error ?? polls.error;

  return (
    <View className="flex-1 bg-app">
      {/* Immersive header */}
      <View style={{ height: 210 }}>
        {safeMediaUrl(event.coverUrl) && (
          <Image
            source={{ uri: safeMediaUrl(event.coverUrl)! }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        )}
        <LinearGradient
          colors={["rgba(10,10,20,0.5)", "rgba(10,10,20,0.75)", palette.app]}
          className="absolute inset-0"
        />
        <View
          className="absolute inset-x-4 flex-row items-center gap-3"
          style={{ top: insets.top + 6 }}
        >
          <IconButton glass onPress={goBack}>
            <ChevronLeft size={22} color="#FFF" />
          </IconButton>
          <View className="flex-1">
            <Badge label="Live now" tone="live" dot />
          </View>
          {isHost && (
            <IconButton glass onPress={() => setShowAnnounce(true)}>
              <Megaphone size={19} color="#FFF" />
            </IconButton>
          )}
        </View>
        <View className="absolute inset-x-4 bottom-3 gap-1">
          <AppText variant="title" className="text-white" numberOfLines={1}>
            {event.title}
          </AppText>
          <View className="flex-row items-center gap-2">
            <View className="flex-row">
              {checkedIn.slice(0, 5).map((m, i) => (
                <View key={m.id} style={{ marginLeft: i === 0 ? 0 : -8 }}>
                  <Avatar uri={m.user.avatarUrl} name={m.user.displayName} size="xs" />
                </View>
              ))}
            </View>
            <AppText variant="caption" className="text-white/75">
              {checkedIn.length} here · {event.counts.approved} going
            </AppText>
          </View>
        </View>
      </View>

      {/* Check-in strip */}
      {membership && !membership.checkedInAt && (
        <AnimatedPressable
          accessibilityRole="button"
          disabled={checkIn.busy}
          onPress={() => checkIn.run()}
          className="mx-4 mt-3 flex-row items-center gap-3 rounded-lg border border-success/40 bg-success-soft px-4 py-3"
        >
          <UserCheck size={18} color={palette.success} />
          <AppText variant="bodyMedium" className="flex-1">
            Arrived? Check in so friends can find you
          </AppText>
          <AppText variant="captionMedium" style={{ color: palette.success }}>
            Check in
          </AppText>
        </AnimatedPressable>
      )}

      {/* Tabs */}
      <View className="px-4 py-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "feed", label: "Feed" },
            { value: "wall", label: `Wall (${Math.max(event.counts.media, wall.media.length)})` },
            { value: "people", label: `People` },
          ]}
        />
      </View>
      {uploads.length > 0 && (
        <View className="px-4 pb-3">
          <UploadTray uploads={uploads} onRetry={retryUpload} onRemove={remove} />
        </View>
      )}

      {tab === "feed" && (
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 170 }}
        >
          <View className="gap-3 px-4">
            {/* Host quick actions */}
            {isHost && (
              <View className="flex-row gap-2.5">
                <Button
                  title="Announce"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  icon={<Megaphone size={14} color={palette.brand} />}
                  onPress={() => setShowAnnounce(true)}
                />
                <Button
                  title="New poll"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  icon={<Plus size={14} color={palette.brand} />}
                  onPress={() => setShowPoll(true)}
                />
              </View>
            )}

            {/* Announcements */}
            {feed.map((a) => (
              <Card key={a.id} className="gap-1.5 p-4" elevated>
                <View className="flex-row items-center gap-2">
                  {a.pinned ? (
                    <Pin size={13} color={palette.warning} />
                  ) : (
                    <Megaphone size={13} color={palette.brand} />
                  )}
                  <AppText variant="micro" className="uppercase tracking-wider text-brand font-sans-semibold">
                    Host announcement
                  </AppText>
                  <AppText variant="micro" className="ml-auto">
                    {fromNow(a.createdAt)}
                  </AppText>
                </View>
                <AppText variant="bodyMedium">
                  {a.text}
                </AppText>
              </Card>
            ))}

            {/* Polls */}
            {votes.map((p) => (
              <PollCard key={p.id} poll={p} />
            ))}

            {/* Event chat entry */}
            <AnimatedPressable
              onPress={() => openChat.run(event.id)}
              className="flex-row items-center gap-3 rounded-lg border border-line bg-surface p-4"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
                <MessageCircle size={18} color={palette.brand} />
              </View>
              <View className="flex-1">
                <AppText variant="bodySemibold">
                  Party group chat
                </AppText>
                <AppText variant="caption">Everyone who&apos;s in is there</AppText>
              </View>
            </AnimatedPressable>

            {feedError ? (
              <LoadError
                error={feedError}
                onRetry={() => {
                  announcements.retry();
                  polls.retry();
                }}
              />
            ) : announcements.loading || polls.loading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : feed.length === 0 && votes.length === 0 ? (
              <EmptyState
                emoji="🎛️"
                title="The night is young"
                message={
                  isHost
                    ? "Post an announcement or start a poll to hype the crowd."
                    : "Host updates, polls and drops will appear here."
                }
              />
            ) : null}
          </View>
        </ScrollView>
      )}

      {tab === "wall" && (
        <MediaGrid
          media={wall.media}
          onEndReached={wall.loadMore}
          paddingBottom={170}
          empty={
            wall.error ? (
              <LoadError error={wall.error} onRetry={wall.retry} />
            ) : wall.loading ? (
              <Skeleton className="h-52 w-full rounded-md" />
            ) : (
              <EmptyState
                emoji="📸"
                title="Nothing on the wall yet"
                message="Be the one who captures the first moment of the night."
                actionTitle="Add a photo"
                onAction={() => share.run("library")}
              />
            )
          }
        />
      )}

      {tab === "people" && (
        <FlashList
          data={members}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <PersonRow member={item} />}
          contentContainerStyle={{ paddingBottom: 170 }}
        />
      )}

      {/* Bottom: camera + reactions */}
      <View
        className="absolute inset-x-0 bottom-0 gap-3 border-t border-white/10 bg-app px-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 14) }}
      >
        <LiveReactionOverlay eventId={event.id} />
        <View className="flex-row gap-2.5">
          <Button
            title="Camera"
            variant="glass"
            className="flex-1"
            icon={<Camera size={16} color="#FFF" />}
            onPress={() => share.run("camera")}
          />
          <Button
            title="Add to wall"
            variant="live"
            className="flex-1"
            icon={<Plus size={16} color="#FFF" />}
            onPress={() => share.run("library")}
          />
        </View>
      </View>

      {/* Announce sheet */}
      <Sheet visible={showAnnounce} onClose={() => setShowAnnounce(false)}>
        <AppText variant="heading" className="mb-4">
          Announce to everyone
        </AppText>
        <Input
          placeholder="The rooftop bar is now open 🍹"
          multiline
          multilineHeight={80}
          value={announceText}
          onChangeText={setAnnounceText}
          maxLength={ANNOUNCEMENT_MAX}
          error={announce.error ?? undefined}
          containerClassName="mb-5"
        />
        <Button
          title="Send announcement"
          size="lg"
          fullWidth
          disabled={!announceText.trim()}
          loading={announce.busy}
          onPress={() => announce.run()}
        />
      </Sheet>

      {/* Poll sheet */}
      <Sheet visible={showPoll} onClose={() => setShowPoll(false)}>
        <AppText variant="heading" className="mb-4">
          Start a poll
        </AppText>
        <Input
          label="Question"
          placeholder="What's the 01:00 vibe?"
          value={pollQuestion}
          onChangeText={setPollQuestion}
          maxLength={QUESTION_MAX}
          containerClassName="mb-4"
        />
        <Input
          label="Options · one per line"
          placeholder={"Keep the disco going\nSwitch to techno"}
          multiline
          multilineHeight={90}
          value={pollOptions}
          onChangeText={setPollOptions}
          hint={`2 to ${POLL_OPTIONS_MAX} different options`}
          error={launchPoll.error ?? undefined}
          containerClassName="mb-5"
        />
        <Button
          title="Launch poll"
          size="lg"
          fullWidth
          disabled={
            !pollQuestion.trim() || options.length < 2 || options.length > POLL_OPTIONS_MAX
          }
          loading={launchPoll.busy}
          onPress={() => launchPoll.run()}
        />
      </Sheet>
    </View>
  );
}
