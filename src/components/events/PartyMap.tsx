import React, { useMemo, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import * as Haptics from "expo-haptics";
import { OsmMap } from "@/components/maps/OsmMap";
import { useShadow } from "@/theme/ThemeProvider";
import type { GeoPointLite, TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { EventRow } from "./EventRow";

const GAP = 12;

/**
 * Parties as doors on the street, and the same parties as cards below. They
 * are one thing: tap a door and it swings open and brings its card, swipe the
 * cards and the next door opens. Tapping an open door goes in.
 */
export function PartyMap({
  events,
  center,
  bottom = 0,
}: {
  events: TipsyEvent[];
  center: GeoPointLite;
  /** Room for what lies over the lower edge. */
  bottom?: number;
}) {
  const router = useRouter();
  const shadow = useShadow();
  const { width } = useWindowDimensions();
  const [openId, setOpenId] = useState<string | null>(null);
  const cards = useRef<FlashListRef<TipsyEvent>>(null);
  const cardWidth = Math.min(width - 56, 360);

  const markers = useMemo(
    () =>
      events.map((e) => ({
        id: e.id,
        latitude: e.location.approx.latitude,
        longitude: e.location.approx.longitude,
        name: e.title,
        category: e.category,
        live: deriveEventState(e) === "live",
      })),
    [events],
  );

  const tap = (id: string | null) => {
    if (id && id === openId) return router.push(`/event/${id}`);
    setOpenId(id);
    const index = events.findIndex((e) => e.id === id);
    if (index < 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    cards.current?.scrollToOffset({ offset: index * (cardWidth + GAP), animated: true });
  };

  return (
    <View className="flex-1 overflow-hidden bg-sunken">
      <OsmMap center={center} markers={markers} selectedId={openId} onMarkerPress={tap} />
      {events.length > 0 && (
        <View className="absolute inset-x-0" style={{ bottom: bottom + 12 }}>
          <FlashList
            ref={cards}
            horizontal
            data={events}
            keyExtractor={(e) => e.id}
            renderItem={({ item }) => (
              <View style={{ width: cardWidth, marginRight: GAP, paddingBottom: 14 }}>
                <View className="rounded-lg bg-elevated px-3 py-1.5" style={shadow}>
                  <EventRow event={item} />
                </View>
              </View>
            )}
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardWidth + GAP}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: 20 }}
            onMomentumScrollEnd={(e) => {
              const at = Math.round(e.nativeEvent.contentOffset.x / (cardWidth + GAP));
              setOpenId(events[Math.min(at, events.length - 1)]?.id ?? null);
            }}
          />
        </View>
      )}
    </View>
  );
}
