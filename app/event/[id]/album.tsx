import React from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ImagePlus } from "lucide-react-native";
import { useEvent, useMyMembership } from "@/hooks/useEvents";
import { useEventMedia } from "@/hooks/useSocial";
import { useAction } from "@/hooks/useAction";
import { useUploads } from "@/hooks/useUploads";
import { useMyUserId } from "@/store/authStore";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { MediaGrid } from "@/components/media/MediaGrid";
import { UploadTray } from "@/components/media/UploadTray";
import { pluralize } from "@/utils/format";
import { isEventHost } from "@/utils/eventState";
import {
  AppText,
  Button,
  EmptyState,
  Header,
  LoadError,
  NotAvailable,
  Skeleton,
} from "@/components/ui";

export default function EventAlbum() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { membership, loading: memberLoading } = useMyMembership(id);
  const { event, loading: eventLoading, error: eventError, retry: retryEvent } = useEvent(id, !!membership);
  const inside = !!membership || isEventHost(event, userId);
  const { media, loading, error, retry, loadMore } = useEventMedia(id, inside);
  const { uploads, add, retry: retryUpload, remove } = useUploads(id);
  const upload = useAction(async () => {
    const picked = await pickFromLibrary({ allowVideo: true });
    if (picked) add(picked);
  });

  if (!eventLoading && !memberLoading && !inside) {
    return (
      <NotAvailable
        title="Guests only"
        message="The album is for people who were on the list."
        error={eventError}
        onRetry={retryEvent}
      />
    );
  }

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Event album"
        subtitle={event?.title}
        right={
          <Button
            title="Add"
            size="sm"
            icon={<ImagePlus size={14} color="#FFF" />}
            onPress={() => upload.run()}
          />
        }
      />
      <MediaGrid
        media={media}
        onEndReached={loadMore}
        header={
          <View className="gap-3 pb-3">
            <UploadTray uploads={uploads} onRetry={retryUpload} onRemove={remove} />
            {event && media.length > 0 && (
              <AppText variant="caption">
                {pluralize(Math.max(event.counts.media, media.length), "memory", "memories")} · shared
                by guests
              </AppText>
            )}
          </View>
        }
        empty={
          error ? (
            <LoadError error={error} onRetry={retry} />
          ) : loading || !inside ? (
            <View className="gap-2">
              <Skeleton className="h-52 w-full rounded-md" />
              <Skeleton className="h-52 w-full rounded-md" />
            </View>
          ) : (
            <EmptyState
              emoji="🖼️"
              title="Album is empty"
              message="Photos and videos shared at this party live here."
              actionTitle="Add the first one"
              onAction={() => upload.run()}
            />
          )
        }
      />
    </View>
  );
}
