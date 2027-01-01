import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { MAP_PAGE } from "./mapPage";
import type { MapFrameProps, MapFrameRef } from "./MapFrame";

/** Gives the page what a WebView gives it: a way to talk to the app, and to be drawn on. */
const BRIDGE = `<script>
window.ReactNativeWebView = { postMessage: function (m) { parent.postMessage(m, '*'); } };
window.addEventListener('message', function (e) {
  if (e.source === parent && typeof e.data === 'string' && window.draw) window.draw(JSON.parse(e.data));
});
</script>`;
const PAGE = MAP_PAGE.replace("<head>", `<head>${BRIDGE}`);

/** The map's own page, in a frame that can't reach the app around it. */
export const MapFrame = forwardRef<MapFrameRef, MapFrameProps>(function MapFrame({ onMessage }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const heard = useRef(onMessage);
  heard.current = onMessage;

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && typeof e.data === "string") heard.current(e.data);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  useImperativeHandle(ref, () => ({
    // Sandboxed, it has no address of its own to name here. It gets no secrets: only what the map shows.
    draw: (scene) => frame.current?.contentWindow?.postMessage(scene, "*"),
  }));

  return (
    <iframe
      ref={frame}
      srcDoc={PAGE}
      sandbox="allow-scripts"
      aria-hidden
      tabIndex={-1}
      style={{ flex: 1, width: "100%", height: "100%", border: 0, background: "transparent" }}
    />
  );
});
