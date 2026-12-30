import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import type { TipsyEvent } from "@/types/models";
import { Icon } from "@/components/icons/Icon";
import { useMyMembership } from "@/hooks/useEvents";
import { useEventMedia } from "@/hooks/useSocial";
import { useTheme } from "@/theme/ThemeProvider";
import { dayLabel } from "@/utils/datetime";
import { AnimatedPressable, AppText, ListRow, Skeleton } from "@/components/ui";

const SHOWN = 3;
const GAP = 8;

/** The party this one follows, with its album for whoever may look. */
export function LastTime({ event, isInside }: { event: TipsyEvent; isInside: boolean }) {
  const { previous } = event;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { palette } = useTheme();
  // Whoever was there may look, new list or not.
  const { membership } = useMyMembership(previous?.id);
  const mayLook = !!membership || (isInside && !!previous?.albumShared);
  const { media, loading, error } = useEventMedia(previous?.id, mayLook);
  if (!previous) return null;

  const open = () => router.push(`/event/${previous.id}/album?via=${event.id}`);
  const size = (width - 40 - (SHOWN - 1) * GAP) / SHOWN;
  const more = media.length - SHOWN;
  const when = `${previous.title}, ${dayLabel(previous.startsAt, event.timezone)}`;

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-2">
        <Icon name="again" size={24} playOnMount />
        <AppText variant="heading">Last time</AppText>
      </View>
      {!mayLook ? (
        <>
          <AppText>{when}</AppText>
          {previous.albumShared ? (
            <AppText variant="caption">Get on the list and its photos and videos open up too.</AppText>
          ) : null}
        </>
      ) : error || (!loading && media.length === 0) ? (
        <ListRow
          icon="photo"
          title={previous.title}
          subtitle={error ? "The album doesn't open right now" : "Nobody shared a photo that night"}
          className="px-0"
          chevron={!!membership}
          onPress={membership ? open : undefined}
        />
      ) : (
        <>
          <AppText variant="caption">{when}</AppText>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={`Album of ${previous.title}`}
            pressScale={0.98}
            onPress={open}
            className="flex-row"
            style={{ gap: GAP }}
          >
            {loading
              ? Array.from({ length: SHOWN }, (_, i) => (
                  <Skeleton key={i} className="rounded-md" style={{ width: size, height: size }} />
                ))
              : media.slice(0, SHOWN).map((m, i) => (
                  <View
                    key={m.id}
                    className="items-center justify-center overflow-hidden rounded-md bg-sunken"
                    style={{ width: size, height: size }}
                  >
                    <Image
                      source={{ uri: m.thumbUrl ?? m.url }}
                      style={{ position: "absolute", width: size, height: size }}
                      contentFit="cover"
                      accessible={false}
                    />
                    {i === SHOWN - 1 && more > 0 ? (
                      <View className="absolute inset-0 items-center justify-center bg-black/55">
                        <AppText variant="heading" className="text-white">
                          +{more}
                        </AppText>
                      </View>
                    ) : m.kind === "video" ? (
                      <View className="rounded-md bg-black/55 p-2">
                        <Icon name="play" size={22} color={palette.onPhoto} paint={null} />
                      </View>
                    ) : null}
                  </View>
                ))}
          </AnimatedPressable>
        </>
      )}
    </View>
  );
}
