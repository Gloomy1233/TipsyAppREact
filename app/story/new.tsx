import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import {
  AppText,
  BottomBar,
  Button,
  Chip,
  EmptyState,
  Header,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useClip } from "@/hooks/useClip";
import { useAttendingEvents, useHostedEvents } from "@/hooks/useEvents";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { captureWithCamera, pickFromLibrary, recoverPicked, type PickedMedia } from "@/hooks/useMediaPicker";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { deriveEventState, storyTag } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

/** A party still ahead has nothing to show yet, but its host may want to drum it up. */
const TAGGABLE = ["live", "startingSoon", "upcoming"];

export default function NewStory() {
  const userId = useMyUserId();
  const toast = useToast();
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [posted, setPosted] = useState(false);
  const control = useRef<AbortController | null>(null);

  const hosted = useHostedEvents(userId ?? undefined);
  const attending = useAttendingEvents(userId ?? undefined);
  const parties = [...(hosted.data ?? []), ...(attending.data ?? [])]
    .filter((e) => TAGGABLE.includes(deriveEventState(e)) && storyTag(e))
    .sort((a, b) => a.startsAt - b.startsAt)
    .slice(0, 6);

  useEffect(() => {
    // Android may have closed the app while the camera was open: take that photo.
    recoverPicked()
      .then((lost) => lost && setMedia(lost))
      // Then there is nothing to bring back.
      .catch(() => undefined);
  }, []);

  const pick = useAction(
    async (from: "camera" | "gallery") => {
      const picked =
        from === "camera"
          ? await captureWithCamera({ allowVideo: true })
          : await pickFromLibrary({ allowVideo: true });
      if (picked) setMedia(picked);
    },
    { title: copy.common.couldntOpenThat },
  );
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
      toast.show("success", copy.storyNew.yourStoryIsUp, copy.storyNew.itsGoneIn24);
      setPosted(true);
    },
    { title: copy.storyNew.couldntPostYourStory },
  );
  const guard = useLeaveGuard(!!media && !posted);
  // Once `posted` has switched the question off.
  useEffect(() => {
    if (posted) goBack();
  }, [posted]);

  const clip = useClip(media?.kind === "video" ? media.uri : null);

  return (
    <View className="flex-1 bg-app">
      <Header title={copy.storyNew.newStory} subtitle={copy.storyNew.upFor24Hours} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow gap-5 px-5 pb-8"
        showsVerticalScrollIndicator={false}
      >
        {media ? (
          <>
            <View className="min-h-[360px] flex-1 overflow-hidden rounded-lg bg-black">
              {media.kind === "video" ? (
                <>
                  <ClipView clip={clip} style={{ position: "absolute", inset: 0 }} />
                  <ClipButtons clip={clip} style={{ position: "absolute", right: 12, bottom: 12 }} />
                </>
              ) : (
                <Image
                  source={{ uri: media.uri }}
                  style={{ position: "absolute", width: "100%", height: "100%" }}
                  contentFit="cover"
                  accessibilityLabel={copy.storyNew.yourPhoto}
                />
              )}
            </View>
            {parties.length > 0 ? (
              <View className="gap-2.5">
                <AppText variant="label">{copy.storyNew.whichPartyOptional}</AppText>
                <View className="flex-row flex-wrap gap-2">
                  {parties.map((e) => (
                    <Chip
                      key={e.id}
                      label={e.title}
                      icon="party"
                      selected={eventId === e.id}
                      onPress={() => setEventId(eventId === e.id ? null : e.id)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View className="flex-1 justify-center">
            <EmptyState
              icon="camera"
              title={copy.storyNew.showThemTheNight}
              message={copy.storyNew.aPhotoOrA}
            />
          </View>
        )}
      </ScrollView>

      <BottomBar>
        {post.busy ? (
          <>
            <AppText
              variant="bodyMedium"
              className="flex-1"
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
            >
              {copy.storyNew.posting(Math.round(progress * 100))}
            </AppText>
            <Button title={copy.storyNew.stop} variant="secondary" onPress={() => control.current?.abort()} />
          </>
        ) : media ? (
          <>
            <Button
              title={copy.storyNew.change}
              variant="secondary"
              size="lg"
              accessibilityLabel={copy.storyNew.pickAnotherPhotoOr}
              onPress={() => setMedia(null)}
            />
            <Button title={copy.storyNew.postStory} size="lg" className="flex-1" onPress={() => post.run()} />
          </>
        ) : (
          <>
            <Button
              title={copy.storyNew.gallery}
              variant="secondary"
              size="lg"
              icon="addPhoto"
              className="flex-1"
              onPress={() => pick.run("gallery")}
            />
            <Button
              title={copy.storyNew.camera}
              size="lg"
              icon="camera"
              className="flex-1"
              onPress={() => pick.run("camera")}
            />
          </>
        )}
      </BottomBar>
      {guard}
    </View>
  );
}
