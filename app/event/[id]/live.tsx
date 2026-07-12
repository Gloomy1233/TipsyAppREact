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
import {
  useEvent,
  useEventMembers,
} from "@/hooks/useEvents";
import { useEventMedia } from "@/hooks/useSocial";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import type { EventAnnouncement, EventPoll } from "@/types/models";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { fromNow } from "@/utils/datetime";
import { pickFromLibrary, captureWithCamera } from "@/hooks/useMediaPicker";
import { LiveReactionOverlay } from "@/components/events/LiveReactionOverlay";
import { PollCard } from "@/components/events/PollCard";
import { MediaGrid } from "@/components/media/MediaGrid";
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
  SegmentedControl,
  Sheet,
  useToast,
} from "@/components/ui";

type LiveTab = "feed" | "wall" | "people";

export default function LiveEventMode() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const toast = useToast();
  const userId = useMyUserId();

  const { event } = useEvent(id);
  const { members } = useEventMembers(id);
  const { media } = useEventMedia(id);
  const { data: announcements } = useSubscription<EventAnnouncement[]>(
    id ? (cb) => getApi().subscribeAnnouncements(id, cb) : null,
    [id],
  );
  const { data: polls } = useSubscription<EventPoll[]>(
    id ? (cb) => getApi().subscribePolls(id, cb) : null,
    [id],
  );

  const [tab, setTab] = useState<LiveTab>("feed");
  const [showAnnounce, setShowAnnounce] = useState(false);
  const [announceText, setAnnounceText] = useState("");
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState("");
  const [uploading, setUploading] = useState(false);

  const isHost =
    !!event && !!userId &&
    (event.hostId === userId || event.coHostIds.includes(userId));
  const checkedIn = useMemo(
    () => members.filter((m) => m.checkedInAt),
    [members],
  );
  const meCheckedIn = members.some(
    (m) => m.userId === userId && m.checkedInAt,
  );

  if (!event) return <View className="flex-1 bg-app" />;

  const shareMedia = async (source: "camera" | "library") => {
    const picked =
      source === "camera"
        ? await captureWithCamera({ allowVideo: true })
        : await pickFromLibrary({ allowVideo: true });
    if (!picked || !userId) return;
    setUploading(true);
    try {
      await getApi().uploadMedia(userId, {
        eventId: event.id,
        localUri: picked.uri,
        kind: picked.kind,
        caption: null,
        aspectRatio: picked.aspectRatio,
      });
      toast.show("success", "Added to the wall 📸");
      setTab("wall");
    } finally {
      setUploading(false);
    }
  };

  const postAnnouncement = async () => {
    if (!announceText.trim() || !userId) return;
    await getApi().postAnnouncement(event.id, userId, announceText.trim(), false);
    setAnnounceText("");
    setShowAnnounce(false);
    toast.show("success", "Announcement sent to everyone");
  };

  const createPoll = async () => {
    const options = pollOptions
      .split("\n")
      .map((o) => o.trim())
      .filter(Boolean);
    if (!pollQuestion.trim() || options.length < 2 || !userId) return;
    await getApi().createPoll(event.id, userId, pollQuestion.trim(), options);
    setPollQuestion("");
    setPollOptions("");
    setShowPoll(false);
  };

  return (
    <View className="flex-1 bg-[#0A0A14]">
      {/* Immersive header */}
      <View style={{ height: 210 }}>
        {event.coverUrl && (
          <Image
            source={{ uri: event.coverUrl }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        )}
        <LinearGradient
          colors={["rgba(10,10,20,0.5)", "rgba(10,10,20,0.75)", "#0A0A14"]}
          className="absolute inset-0"
        />
        <View
          className="absolute inset-x-4 flex-row items-center gap-3"
          style={{ top: insets.top + 6 }}
        >
          <IconButton glass onPress={() => router.back()}>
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
              {checkedIn.length} here · {members.length} going
            </AppText>
          </View>
        </View>
      </View>

      {/* Check-in strip */}
      {!meCheckedIn && (
        <AnimatedPressable
          onPress={async () => {
            if (!userId) return;
            await getApi().checkIn(event.id, userId);
            toast.show("success", "Checked in 🥂", "Enjoy the night!");
          }}
          className="mx-4 mt-3 flex-row items-center gap-3 rounded-lg border border-success/40 bg-success-soft px-4 py-3"
        >
          <UserCheck size={18} color={palette.success} />
          <AppText variant="bodyMedium" className="flex-1 text-white">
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
            { value: "wall", label: `Wall (${media.length})` },
            { value: "people", label: `People` },
          ]}
        />
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 170 }}
      >
        {tab === "feed" && (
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
            {(announcements ?? []).map((a) => (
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
                <AppText variant="bodyMedium" className="text-white">
                  {a.text}
                </AppText>
              </Card>
            ))}

            {/* Polls */}
            {(polls ?? []).map((p) => (
              <PollCard key={p.id} poll={p} />
            ))}

            {/* Event chat entry */}
            <AnimatedPressable
              onPress={async () => {
                for (const cid of [`c_event_${event.id}`, `event_${event.id}`]) {
                  const chat = await getApi().getChat(cid);
                  if (chat) {
                    router.push(`/chat/${chat.id}`);
                    return;
                  }
                }
              }}
              className="flex-row items-center gap-3 rounded-lg border border-line bg-surface p-4"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
                <MessageCircle size={18} color={palette.brand} />
              </View>
              <View className="flex-1">
                <AppText variant="bodySemibold" className="text-white">
                  Party group chat
                </AppText>
                <AppText variant="caption">Everyone who&apos;s in is there</AppText>
              </View>
            </AnimatedPressable>

            {(announcements ?? []).length === 0 && (polls ?? []).length === 0 && (
              <EmptyState
                emoji="🎛️"
                title="The night is young"
                message={
                  isHost
                    ? "Post an announcement or start a poll to hype the crowd."
                    : "Host updates, polls and drops will appear here."
                }
              />
            )}
          </View>
        )}

        {tab === "wall" && (
          <View className="px-4">
            {media.length === 0 ? (
              <EmptyState
                emoji="📸"
                title="Nothing on the wall yet"
                message="Be the one who captures the first moment of the night."
                actionTitle="Add a photo"
                onAction={() => shareMedia("library")}
              />
            ) : (
              <MediaGrid media={media} />
            )}
          </View>
        )}

        {tab === "people" && (
          <View className="gap-1 px-4">
            {members.map((m) => (
              <AnimatedPressable
                key={m.id}
                onPress={() => router.push(`/user/${m.userId}`)}
                className="flex-row items-center gap-3 rounded-lg px-2 py-2.5"
              >
                <Avatar
                  uri={m.user.avatarUrl}
                  name={m.user.displayName}
                  size="md"
                  online={!!m.checkedInAt}
                />
                <View className="flex-1">
                  <AppText variant="bodyMedium" className="text-white">
                    {m.user.displayName}
                  </AppText>
                  <AppText variant="micro">
                    {m.role === "host"
                      ? "Host"
                      : m.role === "cohost"
                        ? "Co-host"
                        : m.checkedInAt
                          ? "Here now"
                          : "On the list"}
                  </AppText>
                </View>
                {m.checkedInAt ? (
                  <Badge label="Here" tone="success" />
                ) : null}
              </AnimatedPressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Bottom: camera + reactions */}
      <View
        className="absolute inset-x-0 bottom-0 gap-3 border-t border-white/10 bg-[#0A0A14]/95 px-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 14) }}
      >
        <LiveReactionOverlay eventId={event.id} />
        <View className="flex-row gap-2.5">
          <Button
            title="Camera"
            variant="glass"
            className="flex-1"
            loading={uploading}
            icon={<Camera size={16} color="#FFF" />}
            onPress={() => shareMedia("camera")}
          />
          <Button
            title="Add to wall"
            variant="live"
            className="flex-1"
            loading={uploading}
            icon={<Plus size={16} color="#FFF" />}
            onPress={() => shareMedia("library")}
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
          containerClassName="mb-5"
        />
        <Button
          title="Send announcement"
          size="lg"
          fullWidth
          disabled={!announceText.trim()}
          onPress={postAnnouncement}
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
          containerClassName="mb-4"
        />
        <Input
          label="Options · one per line"
          placeholder={"Keep the disco going\nSwitch to techno"}
          multiline
          multilineHeight={90}
          value={pollOptions}
          onChangeText={setPollOptions}
          containerClassName="mb-5"
        />
        <Button
          title="Launch poll"
          size="lg"
          fullWidth
          disabled={
            !pollQuestion.trim() ||
            pollOptions.split("\n").filter((o) => o.trim()).length < 2
          }
          onPress={createPoll}
        />
      </Sheet>
    </View>
  );
}
