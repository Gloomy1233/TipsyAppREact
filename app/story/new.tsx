import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { Camera, ImagePlus } from "lucide-react-native";
import { useAttendingEvents, useHostedEvents } from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { captureWithCamera, pickFromLibrary, recoverPicked, type PickedMedia } from "@/hooks/useMediaPicker";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { deriveEventState } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AppText,
  Button,
  Chip,
  Header,
  useToast,
} from "@/components/ui";

export default function NewStory() {
  const userId = useMyUserId();
  const toast = useToast();
  const { palette } = useTheme();
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const control = useRef<AbortController | null>(null);

  const hosted = useHostedEvents(userId ?? undefined);
  const attending = useAttendingEvents(userId ?? undefined);

  // Events I can tag: live or recent ones I host/attend.
  const taggable = [...(hosted.data ?? []), ...(attending.data ?? [])]
    .filter((e) => {
      const s = deriveEventState(e);
      return s === "live" || s === "startingSoon" || s === "upcoming";
    })
    .slice(0, 6);

  const pick = useAction(
    async (from: "camera" | "gallery") => {
      const picked =
        from === "camera"
          ? await captureWithCamera({ allowVideo: true })
          : await pickFromLibrary({ allowVideo: true });
      if (picked) setMedia(picked);
    },
    { title: "Couldn't open that" },
  );

  useEffect(() => {
    // Android may have closed the app while the camera was open: take that photo
    // first. Otherwise straight into the gallery.
    recoverPicked()
      .catch(() => null)
      .then((lost) => {
        if (lost) setMedia(lost);
        else void pick.run("gallery");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const post = useAction(
    async () => {
      if (!media || !userId) return;
      setProgress(0);
      control.current = new AbortController();
      await getApi().postStory(
        userId,
        { localUri: media.uri, kind: media.kind, eventId },
        { onProgress: setProgress, signal: control.current.signal },
      );
      toast.show("success", "Story posted ✨", "It disappears in 24 hours.");
      goBack();
    },
    { title: "Couldn't post your story" },
  );

  return (
    <View className="flex-1 bg-app">
      <Header title="New story" subtitle="Visible for 24 hours" />
      <ScrollView
        contentContainerClassName="gap-5 px-5 pb-16 pt-2"
        showsVerticalScrollIndicator={false}
      >
        <View className="h-[420px] items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface">
          {media ? (
            <Image
              source={{ uri: media.uri }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
            />
          ) : (
            <View className="items-center gap-3">
              <ImagePlus size={34} color={palette.inkFaint} />
              <AppText variant="caption">Pick a photo or video</AppText>
            </View>
          )}
        </View>

        <View className="flex-row gap-2.5">
          <Button
            title="Camera"
            variant="secondary"
            className="flex-1"
            icon={<Camera size={15} color={palette.brand} />}
            onPress={() => pick.run("camera")}
          />
          <Button
            title="Gallery"
            variant="secondary"
            className="flex-1"
            icon={<ImagePlus size={15} color={palette.brand} />}
            onPress={() => pick.run("gallery")}
          />
        </View>

        {taggable.length > 0 && (
          <View>
            <AppText variant="label" className="mb-2.5">
              Tag an event (optional)
            </AppText>
            <View className="flex-row flex-wrap gap-2">
              {taggable.map((e) => (
                <Chip
                  key={e.id}
                  label={e.title}
                  emoji="🎉"
                  selected={eventId === e.id}
                  onPress={() => setEventId(eventId === e.id ? null : e.id)}
                />
              ))}
            </View>
          </View>
        )}

        <Button
          title={post.busy ? `Posting… ${Math.round(progress * 100)}%` : "Share story"}
          size="lg"
          fullWidth
          disabled={!media || post.busy}
          onPress={() => post.run()}
        />
        {post.busy && (
          <Button title="Cancel" variant="ghost" fullWidth onPress={() => control.current?.abort()} />
        )}
      </ScrollView>
    </View>
  );
}
