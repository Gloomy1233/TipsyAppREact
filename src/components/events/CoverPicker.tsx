import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { Icon } from "@/components/icons/Icon";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { AnimatedPressable, AppText, Button, IconButton } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useClip } from "@/hooks/useClip";
import { pickClip, pickFromLibrary } from "@/hooks/useMediaPicker";
import { videoStill } from "@/services/videoStill";

export interface Cover {
  photo: string | null;
  video: string | null;
  /** The photo was taken out of the video, so another video brings another one. */
  photoFromVideo: boolean;
}

/**
 * The front of a party: a photo, or a few seconds of video with a photo of its
 * own for cards. The box has the shape cards have.
 */
export function CoverPicker({ value, onChange }: { value: Cover; onChange: (cover: Cover) => void }) {
  const { width } = useWindowDimensions();
  const height = Math.round(Math.min(width - 40, 560) / 1.5);
  const { photo, video, photoFromVideo } = value;
  const clip = useClip(video);

  const pickPhoto = useAction(
    async () => {
      const picked = await pickFromLibrary({ aspect: [3, 2] });
      if (picked) onChange({ photo: picked.uri, video, photoFromVideo: false });
    },
    { title: "Couldn't use that photo" },
  );
  const pickVideo = useAction(
    async () => {
      const uri = await pickClip();
      if (!uri) return;
      const ownPhoto = !!photo && !photoFromVideo;
      onChange({
        photo: ownPhoto ? photo : await videoStill(uri),
        video: uri,
        photoFromVideo: !ownPhoto,
      });
    },
    { title: "Couldn't use that video" },
  );

  return (
    <View className="gap-2.5">
      {photo || video ? (
        <View className="overflow-hidden rounded-lg border border-line bg-surface" style={{ height }}>
          <Image source={{ uri: photo ?? undefined }} style={{ flex: 1 }} contentFit="cover" />
          {video ? (
            <>
              <ClipView clip={clip} style={{ position: "absolute", inset: 0 }} />
              <ClipButtons clip={clip} style={{ position: "absolute", left: 10, bottom: 10 }} />
            </>
          ) : null}
          <View className="absolute right-2.5 top-2.5">
            <IconButton
              icon="remove"
              label={video ? "Remove the video" : "Remove the photo"}
              look="glass"
              onPress={() =>
                onChange({
                  photo: video && !photoFromVideo ? photo : null,
                  video: null,
                  photoFromVideo: false,
                })
              }
            />
          </View>
        </View>
      ) : (
        <AnimatedPressable
          accessibilityLabel="Add a cover photo"
          onPress={() => pickPhoto.run()}
          className="items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong bg-surface px-6"
          style={{ height }}
        >
          <Icon name="addPhoto" size={40} />
          <AppText variant="bodyMedium">Add a cover</AppText>
          <AppText variant="caption" className="text-center">
            Optional. It&apos;s the first thing people see of your party
          </AppText>
        </AnimatedPressable>
      )}
      <View className="flex-row gap-2.5">
        <Button
          title={photo ? "Change photo" : "Photo"}
          variant="secondary"
          size="sm"
          icon="photo"
          className="flex-1"
          onPress={() => pickPhoto.run()}
        />
        <Button
          title={video ? "Change video" : "Short video"}
          variant="secondary"
          size="sm"
          icon="video"
          className="flex-1"
          loading={pickVideo.busy}
          onPress={() => pickVideo.run()}
        />
      </View>
      <AppText variant="caption">
        {video
          ? photoFromVideo
            ? "Cards show a still from your video. Pick a photo to show that instead."
            : "Cards show your photo. The video plays when someone opens your party."
          : "A video up to 20 seconds plays when someone opens your party."}
      </AppText>
    </View>
  );
}
