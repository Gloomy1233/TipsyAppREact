import React from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { MediaGrid, PlayAll } from "@/components/media/MediaGrid";
import { UploadTray } from "@/components/media/UploadTray";
import {
  AppText,
  BottomBar,
  Button,
  EmptyState,
  Header,
  LoadError,
  NotAvailable,
  Skeleton,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useEvent, useMyMembership } from "@/hooks/useEvents";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { useEventMedia } from "@/hooks/useSocial";
import { useUploads } from "@/hooks/useUploads";
import { useMyUserId } from "@/store/authStore";
import { isEventHost } from "@/utils/eventState";
import { copy } from "@/copy";
import { hasExtra } from "@/utils/extras";

export default function EventAlbum() {
  /** `via` is a later party of the same host, whose guests may look too. */
  const { id, via } = useLocalSearchParams<{ id: string; via?: string }>();
  const userId = useMyUserId();
  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading: eventLoading, error: eventError, retry: retryEvent } = useEvent(id, !!membership);
  const wasThere = !!membership || isEventHost(event, userId);
  const later = useMyMembership(via);
  const { event: laterEvent, loading: laterLoading } = useEvent(via, !!later.membership);
  const last = laterEvent?.previous?.id === id ? laterEvent?.previous : null;
  const invited = !!last?.albumShared && (!!later.membership || isEventHost(laterEvent, userId));
  const inside = wasThere || invited;
  const { media, loading, error, retry, loadMore } = useEventMedia(id, inside);
  const { uploads, add, retry: retryUpload, remove } = useUploads(id);
  const upload = useAction(
    async () => {
      const picked = await pickFromLibrary({ allowVideo: true });
      if (picked) add(picked);
    },
    { title: copy.album.couldntOpenYourGallery },
  );

  const deciding = eventLoading || memberLoading || (!!via && (later.loading || laterLoading));
  if (!deciding && !inside) {
    return (
      <NotAvailable
        title={copy.album.guestsOnly}
        message={copy.album.theAlbumIsFor}
        error={eventError ?? memberError}
        onRetry={() => {
          retryEvent();
          retryMember();
        }}
      />
    );
  }

  const count = Math.max(event?.counts.media ?? 0, media.length);
  const title = event?.title ?? last?.title;
  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.album.album}
        subtitle={[title, count > 0 && copy.album.countPhotos(count)].filter(Boolean).join(", ")}
      />
      <View className="flex-1">
        <MediaGrid
          media={media}
          onEndReached={loadMore}
          paddingBottom={32}
          header={
            uploads.length > 0 || (invited && !wasThere) || (wasThere && media.length > 1) ? (
              <View className="gap-3 pb-1">
                <UploadTray uploads={uploads} onRetry={retryUpload} onRemove={remove} />
                {invited && !wasThere ? (
                  <AppText variant="caption">
                    {copy.album.fromLastTimeThe(laterEvent?.title)}
                  </AppText>
                ) : null}
                {wasThere ? <PlayAll eventId={id} count={media.length} /> : null}
              </View>
            ) : undefined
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
                title={copy.album.nothingHereYet}
                message={
                  wasThere
                    ? copy.album.gotOneFromThat
                    : copy.album.nobodyHasAddedA
                }
              />
            )
          }
        />
      </View>
      {wasThere && (!event || hasExtra(event, "wall")) ? (
        <BottomBar>
          <Button title={copy.album.addAPhotoOr} icon="addPhoto" size="lg" fullWidth onPress={() => upload.run()} />
        </BottomBar>
      ) : null}
    </View>
  );
}
