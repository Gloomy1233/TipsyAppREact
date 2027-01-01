import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { OsmMap } from "@/components/maps/OsmMap";
import { IconButton } from "@/components/ui";
import { copy } from "@/copy";
import { FrameWidth } from "@/hooks/useFrame";
import { useShadow } from "@/theme/ThemeProvider";
import type { GeoPointLite, TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { EventRow } from "./EventRow";

/** The parties at the left, and the same ones as doors on the street beside them. For wide windows. */
export function PartyStreet({
  events,
  center,
  me,
  width,
  children,
}: {
  events: TipsyEvent[];
  center: GeoPointLite;
  me: GeoPointLite | null;
  /** Of the page both stand on. */
  width: number;
  /** The list. */
  children: React.ReactNode;
}) {
  const router = useRouter();
  const shadow = useShadow();
  const [openId, setOpenId] = useState<string | null>(null);
  const [returns, setReturns] = useState(0);
  const open = events.find((e) => e.id === openId);
  // One column of cards, or two where the map still gets the larger half.
  const list = width >= 1380 ? 680 : Math.min(400, Math.round(width * 0.44));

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

  return (
    <View className="flex-1 flex-row">
      <View style={{ width: list }}>
        <FrameWidth width={list}>{children}</FrameWidth>
      </View>
      <View className="mb-5 mr-5 flex-1 overflow-hidden rounded-xl border border-edge bg-sunken">
        <OsmMap
          center={center}
          me={me}
          returns={returns}
          markers={markers}
          selectedId={open ? openId : null}
          onMarkerPress={(id) => (id && id === openId ? router.push(`/event/${id}`) : setOpenId(id))}
          below={open ? 130 : 0}
        />
        <View pointerEvents="box-none" className="absolute inset-x-4 bottom-4 flex-row items-end gap-3">
          <IconButton
            icon="place"
            label={me ? copy.explore.backToWhereI : copy.explore.backToTheCenter}
            className="border-line-strong bg-elevated"
            style={shadow}
            onPress={() => setReturns((n) => n + 1)}
          />
          {open ? (
            <View className="max-w-[420px] flex-1 rounded-lg bg-elevated px-3 py-1.5" style={shadow}>
              <EventRow event={open} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
