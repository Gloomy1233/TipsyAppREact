/**
 * The page inside `OsmMap`. It never changes and contains no data: the app
 * sends what to draw afterwards, as JSON, through `window.draw`. So nothing a
 * party contains can become code here.
 *
 * The libraries come from a public server, each with the hash of the file that
 * was checked. A different file isn't run.
 */
const LIBRARIES = {
  leafletCss: [
    "leaflet@1.9.4/dist/leaflet.css",
    "sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H",
  ],
  leaflet: [
    "leaflet@1.9.4/dist/leaflet.js",
    "sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH",
  ],
  glCss: [
    "maplibre-gl@4.7.1/dist/maplibre-gl.css",
    "sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V",
  ],
  gl: [
    "maplibre-gl@4.7.1/dist/maplibre-gl.js",
    "sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj",
  ],
  bridge: [
    "@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js",
    "sha384-4CB9Vtol9LN6lGgBCvmPLbUEZwilrqIvPieSRurgAXAB7FVJaLS9n8WyAIA5wjQ+",
  ],
} as const;

const attributes = ([path, hash]: readonly [string, string], link: "src" | "href") =>
  `${link}="https://unpkg.com/${path}" integrity="${hash}" crossorigin="anonymous"`;
const script = (lib: readonly [string, string]) =>
  `<script ${attributes(lib, "src")} onerror="post({type:'failed'})"></script>`;
const style = (lib: readonly [string, string]) =>
  `<link rel="stylesheet" ${attributes(lib, "href")}>`;

/** Free street maps without a key, also for commercial apps: https://openfreemap.org */
const STREETS = "https://tiles.openfreemap.org/styles/dark";
export const MAP_CREDIT = "OpenFreeMap © OpenMapTiles · Data from OpenStreetMap";

export interface MapScene {
  center: [number, number];
  zoom: number;
  /** Tapping places the pin, and it can be dragged. */
  editable: boolean;
  pin: [number, number] | null;
  circleM: number | null;
  markers: { id: string; at: [number, number]; label: string }[];
}

export const MAP_PAGE = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<script>
function post(m) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
</script>
${style(LIBRARIES.leafletCss)}
${style(LIBRARIES.glCss)}
${script(LIBRARIES.leaflet)}
${script(LIBRARIES.gl)}
${script(LIBRARIES.bridge)}
<style>
html, body, #map { margin: 0; height: 100%; background: #0A0A14; }
.pin { width: 18px; height: 18px; border-radius: 50%; background: #8B5CF6; border: 3px solid #fff; box-shadow: 0 2px 10px rgba(139,92,246,.7); }
.marker { min-width: 36px; height: 36px; border-radius: 18px; background: #131320; border: 2px solid #fff; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 4px 14px rgba(0,0,0,.45); }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  if (!window.L) return;
  var map = L.map('map', { zoomControl: false, attributionControl: false, maxZoom: 18 });
  var pin = null, circle = null, markers = L.layerGroup().addTo(map), last = {};

  // Without 3D graphics the pins still work, only the streets are missing.
  try { L.maplibreGL({ style: '${STREETS}' }).addTo(map); } catch (e) { post({ type: 'noStreets' }); }

  function icon(kind, label, size) {
    var el = document.createElement('div');
    el.className = kind;
    el.textContent = label;
    return L.divIcon({ className: '', html: el, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  }
  function moved(at) { post({ type: 'pin', latitude: at.lat, longitude: at.lng }); }
  function same(key, value) {
    var text = JSON.stringify(value), before = last[key];
    last[key] = text;
    return text === before;
  }

  window.draw = function (s) {
    if (!same('center', [s.center, s.zoom])) map.setView(s.center, s.zoom);
    if (!same('pin', s.pin)) {
      if (pin && !s.pin) { pin.remove(); pin = null; }
      if (s.pin && !pin) {
        pin = L.marker(s.pin, { icon: icon('pin', '', 24), draggable: s.editable }).addTo(map);
        pin.on('dragend', function () { moved(pin.getLatLng()); });
      } else if (s.pin) pin.setLatLng(s.pin);
      if (s.pin && !map.getBounds().pad(-0.1).contains(s.pin)) map.setView(s.pin, Math.max(map.getZoom(), s.zoom));
    }
    if (!same('circle', [s.circleM, s.center])) {
      if (circle) { circle.remove(); circle = null; }
      if (s.circleM) circle = L.circle(s.center, { radius: s.circleM, color: '#8B5CF6', fillOpacity: 0.15, weight: 2 }).addTo(map);
    }
    if (!same('markers', s.markers)) {
      markers.clearLayers();
      s.markers.forEach(function (m) {
        L.marker(m.at, { icon: icon('marker', m.label, 36) })
          .on('click', function () { post({ type: 'marker', id: m.id }); })
          .addTo(markers);
      });
    }
    map.off('click');
    if (s.editable) map.on('click', function (e) { moved(e.latlng); });
  };
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
