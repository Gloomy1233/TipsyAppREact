import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { AnimatedPressable, AppText } from "@/components/ui";
import type { GeoPointLite } from "@/types/models";
import { MAP_CREDIT, MAP_PAGE, type MapScene } from "./mapPage";

type MarkerInput = GeoPointLite & {
  id: string;
  /** Emoji or short label on the marker. */
  label?: string;
};

type Props = {
  center: GeoPointLite;
  pin?: GeoPointLite;
  /** Makes the pin editable: tap or drag. */
  onPinChange?: (coords: GeoPointLite) => void;
  markers?: MarkerInput[];
  onMarkerPress?: (id: string) => void;
  /** Radius of the circle around a hidden address, in meters. */
  circleRadiusM?: number;
};

type Message = { type?: string; latitude?: unknown; longitude?: unknown; id?: unknown };

/** Null for anything that isn't a place on earth. */
const point = (p: { latitude?: unknown; longitude?: unknown } | undefined): [number, number] | null => {
  const latitude = Number(p?.latitude ?? NaN);
  const longitude = Number(p?.longitude ?? NaN);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [latitude, longitude] : null;
};

/** What the map should show. Bad coordinates are left out. */
export function sceneOf({ center, pin, onPinChange, markers = [], circleRadiusM }: Props): MapScene {
  return {
    center: point(center) ?? [0, 0],
    zoom: onPinChange ? 15 : 13,
    editable: !!onPinChange,
    pin: point(pin),
    circleM: Number(circleRadiusM) || null,
    markers: markers.flatMap((m) => {
      const at = point(m);
      return at ? [{ id: String(m.id), at, label: String(m.label ?? "🎉") }] : [];
    }),
  };
}

/** Street map: Leaflet with OpenFreeMap's streets, in a WebView. Needs no key. */
export function OsmMap(props: Props) {
  const { onPinChange, onMarkerPress } = props;
  const web = useRef<WebView>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const scene = JSON.stringify(sceneOf(props));

  const draw = useCallback(
    () => web.current?.injectJavaScript(`window.draw && window.draw(${scene}); true;`),
    [scene],
  );
  useEffect(() => {
    if (status === "ready") draw();
  }, [status, draw]);

  const onMessage = (e: WebViewMessageEvent) => {
    let message: Message;
    try {
      message = JSON.parse(e.nativeEvent.data) as Message;
    } catch {
      return; // Not from our page.
    }
    const at = point(message);
    if (message.type === "ready") setStatus("ready");
    else if (message.type === "failed") setStatus("failed");
    else if (message.type === "pin" && at) onPinChange?.({ latitude: at[0], longitude: at[1] });
    else if (message.type === "marker" && typeof message.id === "string") onMarkerPress?.(message.id);
  };

  const source = useMemo(() => ({ html: MAP_PAGE }), []);

  return (
    <View className="flex-1 overflow-hidden bg-sunken">
      <WebView
        key={attempt}
        ref={web}
        source={source}
        originWhitelist={["about:blank"]}
        // The page never goes anywhere. Whatever tries to is not ours.
        onShouldStartLoadWithRequest={({ url }) => url === "about:blank" || url.startsWith("data:")}
        onMessage={onMessage}
        onError={() => setStatus("failed")}
        style={{ flex: 1, backgroundColor: "transparent" }}
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
      />
      {status === "failed" ? (
        <View className="absolute inset-0 items-center justify-center gap-2 bg-sunken px-6">
          <AppText variant="captionMedium" className="text-center">
            The map needs a connection
          </AppText>
          <AnimatedPressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => {
              setStatus("loading");
              setAttempt((n) => n + 1);
            }}
          >
            <AppText variant="captionMedium" className="text-brand">
              Try again
            </AppText>
          </AnimatedPressable>
        </View>
      ) : (
        <View
          pointerEvents="none"
          className="absolute right-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5"
        >
          {/* The map's terms ask for this, readable and always in sight. */}
          <AppText className="text-[9px] text-white/80">{MAP_CREDIT}</AppText>
        </View>
      )}
    </View>
  );
}
