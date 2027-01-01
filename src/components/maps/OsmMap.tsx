import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { AppText, Button, Loader } from "@/components/ui";
import { GLYPHS } from "@/components/icons/glyphs";
import { categoryMeta } from "@/constants/events";
import { MATERIAL } from "@/components/icons/material";
import type { Palette } from "@/theme/palette";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";
import type { EventCategory, GeoPointLite } from "@/types/models";
import { MAP_CREDIT, MAP_PAGE, type MapScene } from "./mapPage";
import { copy } from "@/copy";

/** A party on the map: a door in its color. Close together, they become a building. */
type MarkerInput = GeoPointLite & {
  id: string;
  name: string;
  category: EventCategory;
  live?: boolean;
};

type Props = {
  center: GeoPointLite;
  pin?: GeoPointLite;
  /** Makes the pin editable: tap or drag. */
  onPinChange?: (coords: GeoPointLite) => void;
  markers?: MarkerInput[];
  /** Null when the street beside the doors is tapped. */
  onMarkerPress?: (id: string | null) => void;
  /** This door stands open, and is kept in sight. */
  selectedId?: string | null;
  /** Radius of the circle around a hidden address, in meters. */
  circleRadiusM?: number;
  me?: GeoPointLite | null;
  /** One more, and the map goes back to its center. */
  returns?: number;
  /** How much of the lower edge is covered. */
  below?: number;
  /** A picture of the place, which scrolls along with the page it's in. */
  still?: boolean;
};

type Message = { type?: string; latitude?: unknown; longitude?: unknown; id?: unknown };

/** Null for anything that isn't a place on earth. */
const point = (p: { latitude?: unknown; longitude?: unknown } | undefined): [number, number] | null => {
  const latitude = Number(p?.latitude ?? NaN);
  const longitude = Number(p?.longitude ?? NaN);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [latitude, longitude] : null;
};

/** What the map should show. Bad coordinates are left out. */
export function sceneOf(
  { center, pin, onPinChange, markers = [], selectedId, circleRadiusM, me, returns = 0, below = 0 }: Props,
  palette: Palette,
  flat = false,
): MapScene {
  return {
    look: {
      ...palette.map,
      ink: palette.onPaint,
      edge: palette.elevated,
      light: palette.paint.honey,
      block: palette.paint.lilac,
      pin: palette.paint.coral,
      circle: palette.mark.lilac,
      me: palette.mark.pool,
      flat,
    },
    center: point(center) ?? [0, 0],
    zoom: onPinChange ? 14.5 : 12.5,
    returns,
    me: me ? point(me) : null,
    editable: !!onPinChange,
    pin: point(pin),
    circleM: Number(circleRadiusM) || null,
    markers: markers.flatMap((m) => {
      const at = point(m);
      if (!at) return [];
      const { icon, paint } = categoryMeta(m.category);
      const glyph = GLYPHS[icon];
      return [
        {
          id: String(m.id),
          at,
          name: String(m.name),
          paint: palette.paint[paint],
          sign: flat ? (MATERIAL[icon][1] ?? MATERIAL[icon][0]) : (glyph.still ?? "") + glyph.moving,
          live: !!m.live,
        },
      ];
    }),
    selected: selectedId ?? null,
    below,
  };
}

/**
 * Street map: MapLibre with OpenFreeMap's streets, in a WebView. Needs no key.
 * Screen readers skip it. Wherever it is used, the same is there in words.
 */
export function OsmMap(props: Props) {
  const { onPinChange, onMarkerPress } = props;
  const { palette } = useTheme();
  const material = useMaterial();
  const web = useRef<WebView>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const scene = JSON.stringify(sceneOf(props, palette, material));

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
    else if (message.type === "marker") onMarkerPress?.(typeof message.id === "string" ? message.id : null);
  };

  const source = useMemo(() => ({ html: MAP_PAGE }), []);

  return (
    <View className="flex-1 overflow-hidden bg-sunken" pointerEvents={props.still ? "none" : "auto"}>
      <WebView
        key={attempt}
        ref={web}
        source={source}
        originWhitelist={["about:blank"]}
        // The page never goes anywhere. Whatever tries to is not ours.
        onShouldStartLoadWithRequest={({ url }) => url === "about:blank" || url.startsWith("data:")}
        onMessage={onMessage}
        onError={() => setStatus("failed")}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ flex: 1, backgroundColor: "transparent" }}
        // Inside a page that scrolls, a finger on the map moves the map.
        nestedScrollEnabled
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
      />
      {status === "failed" ? (
        <View className="absolute inset-0 items-center justify-center gap-3 bg-sunken px-6">
          <AppText variant="bodyMedium" className="text-center">
            {copy.osmMap.theMapNeedsA}
          </AppText>
          <Button
            title={copy.common.tryAgain}
            variant="secondary"
            size="sm"
            icon="retry"
            onPress={() => {
              setStatus("loading");
              setAttempt((n) => n + 1);
            }}
          />
        </View>
      ) : (
        <>
          {status === "loading" ? (
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <Loader size={26} label={copy.osmMap.loadingTheMap} />
            </View>
          ) : null}
          <View
            pointerEvents="none"
            className="absolute right-1.5 top-1.5 rounded-xs bg-elevated/90 px-2 py-0.5"
          >
            {/* The map's terms ask for this, readable and always in sight. */}
            <AppText maxFontSizeMultiplier={1.3} className="text-[10px] leading-[13px] text-ink-dim">
              {MAP_CREDIT}
            </AppText>
          </View>
        </>
      )}
    </View>
  );
}
