import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Camera, ImagePlus } from "lucide-react-native";
import { useAttendingEvents, useHostedEvents } from "@/hooks/useEvents";
import { captureWithCamera, pickFromLibrary, type PickedMedia } from "@/hooks/useMediaPicker";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { deriveEventState } from "@/utils/eventState";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AppText,
  Button,
  Chip,
  Header,
  useToast,
} from "@/components/ui";

export default function NewStory() {
  const router = useRouter();
  const userId = useMyUserId();
  const toast = useToast();
  const { palette } = useTheme();
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const hosted = useHostedEvents(userId ?? undefined);
  const attending = useAttendingEvents(userId ?? undefined);

  // Events I can tag: live or recent ones I host/attend.
  const taggable = [...(hosted.data ?? []), ...(attending.data ?? [])]
    .filter((e) => {
      const s = deriveEventState(e);
      return s === "live" || s === "startingSoon" || s === "upcoming";
    })
    .slice(0, 6);

  useEffect(() => {
    // Jump straight into the picker on open for a snappy feel.
    (async () => {
      const picked = await pickFromLibrary({ allowVideo: true });
      if (picked) setMedia(picked);
    })();
  }, []);

  const post = async () => {
    if (!media || !userId) return;
    setPosting(true);
    try {
      await getApi().postStory(userId, {
        localUri: media.uri,
        kind: media.kind,
        eventId,
      });
      toast.show("success", "Story posted ✨", "It disappears in 24 hours.");
      router.back();
    } catch (e) {
      toast.show("error", "Couldn't post story", (e as Error).message);
    } finally {
      setPosting(false);
    }
  };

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
            onPress={async () => {
              const shot = await captureWithCamera({ allowVideo: true });
              if (shot) setMedia(shot);
            }}
          />
          <Button
            title="Gallery"
            variant="secondary"
            className="flex-1"
            icon={<ImagePlus size={15} color={palette.brand} />}
            onPress={async () => {
              const picked = await pickFromLibrary({ allowVideo: true });
              if (picked) setMedia(picked);
            }}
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
          title="Share story"
          size="lg"
          fullWidth
          disabled={!media}
          loading={posting}
          onPress={post}
        />
      </ScrollView>
    </View>
  );
}
