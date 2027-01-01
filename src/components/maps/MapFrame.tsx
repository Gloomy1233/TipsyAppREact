import React, { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { WebView } from "react-native-webview";
import { MAP_PAGE } from "./mapPage";

export interface MapFrameRef {
  /** A `MapScene` as JSON. */
  draw: (scene: string) => void;
}

export interface MapFrameProps {
  onMessage: (data: string) => void;
  onFail: () => void;
}

/** The map's own page, in a WebView. Browsers have `MapFrame.web.tsx`. */
export const MapFrame = forwardRef<MapFrameRef, MapFrameProps>(function MapFrame({ onMessage, onFail }, ref) {
  const web = useRef<WebView>(null);
  const source = useMemo(() => ({ html: MAP_PAGE }), []);
  useImperativeHandle(ref, () => ({
    draw: (scene) => web.current?.injectJavaScript(`window.draw && window.draw(${scene}); true;`),
  }));
  return (
    <WebView
      ref={web}
      source={source}
      originWhitelist={["about:blank"]}
      // The page never goes anywhere. Whatever tries to is not ours.
      onShouldStartLoadWithRequest={({ url }) => url === "about:blank" || url.startsWith("data:")}
      onMessage={(e) => onMessage(e.nativeEvent.data)}
      onError={onFail}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ flex: 1, backgroundColor: "transparent" }}
      // Inside a page that scrolls, a finger on the map moves the map.
      nestedScrollEnabled
      setSupportMultipleWindows={false}
      androidLayerType="hardware"
    />
  );
});
