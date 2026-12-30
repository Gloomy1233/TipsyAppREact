import React from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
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
  /** `via` is a later party of the same host, whose guests may look too. */
  const { id, via } = useLocalSearchParams<{ id: string; via?: string }>();
  const userId = useMyUserId();
  const { membership, loading: memberLoading } = useMyMembership(id);
  const { event, loading: eventLoading, error: eventError, retry: retryEvent } = useEvent(id, !!membership);
  const wasThere = !!membership || isEventHost(event, userId);
  const later = useMyMembership(via);
  const { event: laterEvent, loading: laterLoading } = useEvent(via, !!later.membership);
  const last = laterEvent?.previous?.id === id ? laterEvent?.previous : null;
  const invited = !!last?.albumShared && (!!later.membership || isEventHost(laterEvent, userId));
  const inside = wasThere || invited;
  const { media, loading, error, retry, loadMore } = useEventMedia(id, inside);
  const { uploads, add, retry: retryUpload, remove } = useUploads(id);
  const upload = useAction(async () => {
    const picked = await pickFromLibrary({ allowVideo: true });
    if (picked) add(picked);
  });

  const deciding = eventLoading || memberLoading || (!!via && (later.loading || laterLoading));
  if (!deciding && !inside) {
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
        subtitle={event?.title ?? last?.title}
        right={
          wasThere ? (
            <Button title="Add" size="sm" icon="addPhoto" onPress={() => upload.run()} />
          ) : undefined
        }
      />
      <MediaGrid
        media={media}
        onEndReached={loadMore}
        header={
          <View className="gap-3 pb-3">
            <UploadTray uploads={uploads} onRetry={retryUpload} onRemove={remove} />
            {media.length > 0 && (
              <AppText variant="caption">
                {pluralize(Math.max(event?.counts.media ?? 0, media.length), "memory", "memories")}, shared
                by guests{wasThere ? "" : ". You're looking because the host opened it to your list"}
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
              icon="photo"
              title="Album is empty"
              message="Photos and videos shared at this party live here."
              actionTitle={wasThere ? "Add the first one" : undefined}
              onAction={wasThere ? () => upload.run() : undefined}
            />
          )
        }
      />
    </View>
  );
}
