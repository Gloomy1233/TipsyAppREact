import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ImagePlus } from "lucide-react-native";
import { useEvent } from "@/hooks/useEvents";
import { useEventMedia } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { MediaGrid } from "@/components/media/MediaGrid";
import {
  AppText,
  Button,
  EmptyState,
  Header,
  useToast,
} from "@/components/ui";

export default function EventAlbum() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { event } = useEvent(id);
  const { media, loading } = useEventMedia(id);
  const userId = useMyUserId();
  const toast = useToast();
  const [uploading, setUploading] = useState(false);

  const upload = async () => {
    const picked = await pickFromLibrary({ allowVideo: true });
    if (!picked || !userId || !id) return;
    setUploading(true);
    try {
      await getApi().uploadMedia(userId, {
        eventId: id,
        localUri: picked.uri,
        kind: picked.kind,
        caption: null,
        aspectRatio: picked.aspectRatio,
      });
      toast.show("success", "Added to the album");
    } finally {
      setUploading(false);
    }
  };

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Event album"
        subtitle={event?.title}
        right={
          <Button
            title="Add"
            size="sm"
            loading={uploading}
            icon={<ImagePlus size={14} color="#FFF" />}
            onPress={upload}
          />
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        contentContainerClassName="px-5 pt-2"
      >
        {media.length === 0 && !loading ? (
          <EmptyState
            emoji="🖼️"
            title="Album is empty"
            message="Photos and videos shared at this event live here forever."
            actionTitle="Add the first one"
            onAction={upload}
          />
        ) : (
          <>
            <AppText variant="caption" className="mb-3">
              {media.length} memories · shared by guests
            </AppText>
            <MediaGrid media={media} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
