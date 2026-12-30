import type { Palette } from "@/theme/palette";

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
const STREETS = "https://tiles.openfreemap.org/styles/positron";
export const MAP_CREDIT = "OpenFreeMap © OpenMapTiles · Data from OpenStreetMap";

/** From `palette.ts`: the page has no colors of its own. */
export type MapLook = Palette["map"] & {
  /** Ink on a painted door. */
  ink: string;
  /** Around every door, so it stands off the street. */
  edge: string;
  light: string;
  block: string;
  pin: string;
  circle: string;
};

export interface MapScene {
  look: MapLook;
  center: [number, number];
  zoom: number;
  /** Tapping places the pin, and it can be dragged. */
  editable: boolean;
  pin: [number, number] | null;
  circleM: number | null;
  markers: {
    id: string;
    at: [number, number];
    name: string;
    paint: string;
    /** The sign on the door, as an SVG path. */
    sign: string;
    /** The lights are on. */
    live: boolean;
  }[];
  /** This door stands open. */
  selected: string | null;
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
html, body, #map { margin: 0; height: 100%; background: transparent; }
* { -webkit-tap-highlight-color: transparent; }
.leaflet-marker-icon { outline: none; }
.door { position: relative; width: 40px; height: 54px; transform-origin: 50% 100%; perspective: 170px; transition: transform .28s cubic-bezier(.23,1,.32,1); }
.door::before { content: ""; position: absolute; left: 4px; right: 4px; bottom: -4px; height: 8px; border-radius: 50%; background: var(--shade); }
.room, .leaf { position: absolute; box-sizing: border-box; display: flex; justify-content: center; }
.room { inset: 0; border-radius: 20px 20px 5px 5px; background: var(--light); border: 3px solid var(--edge); }
.leaf { inset: 3px; border-radius: 17px 17px 2px 2px; transform-origin: 0 50%; transition: transform .52s cubic-bezier(.3,.9,.25,1); }
.leaf::after { content: ""; position: absolute; right: 4px; top: 58%; width: 4px; height: 4px; border-radius: 50%; background: var(--ink); }
.door svg { width: 21px; height: 21px; margin-top: 9px; fill: none; stroke: var(--ink); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.room svg { margin-top: 9px; }
.live .room { border-color: var(--light); box-shadow: 0 0 0 3px var(--ink); }
.on .door { transform: scale(1.3); }
.on .leaf { transform: rotateY(76deg); }
.block { width: 54px; height: 60px; box-sizing: border-box; border-radius: 10px 10px 4px 4px; background: var(--block); border: 3px solid var(--edge); display: flex; flex-direction: column; align-items: center; color: var(--ink); font: 800 17px/20px sans-serif; box-shadow: 0 3px 0 -1px var(--shade); }
.windows { display: grid; grid-template-columns: repeat(3, 8px); gap: 4px 5px; margin: 6px 0 3px; }
.windows i { height: 10px; border-radius: 4px 4px 1px 1px; background: var(--ink); opacity: .22; }
.windows i.lit { background: var(--pin); opacity: 1; }
.on .block { border-color: var(--light); }
.pin .leaf { background: var(--pin); }
@media (prefers-reduced-motion: reduce) { .door, .leaf { transition: none; } }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  if (!window.L) return;
  var map = L.map('map', { zoomControl: false, attributionControl: false, maxZoom: 18 });
  var pin = null, circle = null, streets = null, plain = null, last = {}, scene = null;
  var doors = L.layerGroup().addTo(map), shown = {};
  var SVG = 'http://www.w3.org/2000/svg';

  function el(kind, parent) {
    var e = document.createElement('div');
    e.className = kind;
    if (parent) parent.appendChild(e);
    return e;
  }
  function same(key, value) {
    var text = JSON.stringify(value), before = last[key];
    last[key] = text;
    return text === before;
  }
  function moved(at) { post({ type: 'pin', latitude: at.lat, longitude: at.lng }); }

  // The free street style in Tipsy's own paint.
  function painted(style, c) {
    var s = JSON.parse(JSON.stringify(style));
    s.layers = s.layers.filter(function (l) { return l.source !== 'ne2_shaded' && !/shield|railway/.test(l.id); });
    delete s.sources.ne2_shaded;
    s.layers.forEach(function (l) {
      var p = l.paint = l.paint || {}, on = l['source-layer'];
      if (l.type === 'background') p['background-color'] = c.ground;
      else if (l.type === 'fill') {
        p['fill-color'] = on === 'water' ? c.water : on === 'building' ? c.building : /wood|park/.test(l.id) ? c.park : c.ground;
        delete p['fill-outline-color'];
      } else if (l.type === 'line') {
        p['line-color'] = on === 'waterway' ? c.water : on === 'boundary' ? c.label : /casing/.test(l.id) ? c.ground : /minor|path|taxi/.test(l.id) ? c.lane : c.road;
      } else if (l.type === 'symbol') {
        p['text-color'] = /water/.test(l.id) ? c.waterLabel : c.label;
        p['text-halo-color'] = c.ground;
      }
    });
    return s;
  }
  function layStreets() {
    if (!plain) return;
    if (streets) { streets.remove(); streets = null; }
    // Without 3D graphics the doors still work, only the streets are missing.
    try { streets = L.maplibreGL({ style: painted(plain, scene.look) }).addTo(map); } catch (e) { post({ type: 'noStreets' }); }
  }

  function sign(d, parent) {
    var svg = document.createElementNS(SVG, 'svg'), line = document.createElementNS(SVG, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    line.setAttribute('d', d);
    svg.appendChild(line);
    parent.appendChild(svg);
  }
  function door(m) {
    var box = document.createElement('div'), e = el('door' + (m.live ? ' live' : ''), box);
    sign(m.sign, el('room', e));
    var leaf = el('leaf', e);
    leaf.style.background = m.paint;
    sign(m.sign, leaf);
    return box;
  }
  function icon(html, w, h) { return L.divIcon({ className: '', html: html, iconSize: [w, h], iconAnchor: [w / 2, h] }); }

  function place(at, html, w, h, name, tap) {
    var marker = L.marker(at, { icon: icon(html, w, h), alt: name, title: name, riseOnHover: false }).addTo(doors);
    marker.getElement().setAttribute('aria-label', name);
    marker.on('click', tap);
    return marker;
  }

  // Parties whose doors would overlap share a building, with a lit window for each.
  function build() {
    if (!scene) return;
    doors.clearLayers();
    shown = {};
    var zoom = map.getZoom(), groups = [];
    scene.markers.forEach(function (m) {
      var p = map.project(m.at, zoom);
      var near = zoom < 17 && groups.find(function (g) { return Math.abs(g.p.x - p.x) < 40 && Math.abs(g.p.y - p.y) < 46; });
      if (near) near.all.push(m); else groups.push({ p: p, all: [m] });
    });
    groups.forEach(function (g) {
      if (g.all.length === 1) {
        var m = g.all[0];
        shown[m.id] = place(m.at, door(m), 40, 54, m.name, function () { post({ type: 'marker', id: m.id }); });
        return;
      }
      var box = document.createElement('div'), block = el('block', box), windows = el('windows', block);
      for (var i = 0; i < 6; i++) windows.appendChild(document.createElement('i')).className = i < g.all.length ? 'lit' : '';
      block.appendChild(document.createTextNode(String(g.all.length)));
      var spots = L.latLngBounds(g.all.map(function (m) { return m.at; }));
      var marker = place(spots.getCenter(), box, 54, 60, g.all.length + ' parties here. Zoom in', function () {
        map.fitBounds(spots, { padding: [70, 150], maxZoom: Math.max(zoom + 1, 17) });
      });
      g.all.forEach(function (m) { shown[m.id] = marker; });
    });
    mark();
  }
  function mark() {
    Object.keys(shown).forEach(function (id) { shown[id].getElement().classList.remove('on'); shown[id].setZIndexOffset(0); });
    var it = shown[scene.selected];
    if (it) { it.getElement().classList.add('on'); it.setZIndexOffset(1000); }
  }
  // Not on the first view: nothing can be placed before the map has loaded.
  map.on('load', function () { map.on('zoomend', build); });

  window.draw = function (s) {
    scene = s;
    // First: without a center there is no place for anything else.
    if (!same('center', [s.center, s.zoom])) map.setView(s.center, s.zoom);
    if (!same('look', s.look)) {
      var root = document.documentElement.style;
      ['ink', 'edge', 'light', 'block', 'pin', 'shade'].forEach(function (k) { root.setProperty('--' + k, s.look[k]); });
      document.body.style.background = s.look.ground;
      layStreets();
      last.circle = null;
    }
    if (!same('pin', s.pin)) {
      if (pin && !s.pin) { pin.remove(); pin = null; }
      if (s.pin && !pin) {
        var box = el('pin'), e = el('door', box);
        el('room', e);
        el('leaf', e);
        pin = L.marker(s.pin, { icon: icon(box, 40, 54), draggable: s.editable }).addTo(map);
        pin.on('dragend', function () { moved(pin.getLatLng()); });
      } else if (s.pin) pin.setLatLng(s.pin);
      if (s.pin && !map.getBounds().pad(-0.1).contains(s.pin)) map.setView(s.pin, Math.max(map.getZoom(), s.zoom));
    }
    if (!same('circle', [s.circleM, s.center])) {
      if (circle) { circle.remove(); circle = null; }
      if (s.circleM) circle = L.circle(s.center, { radius: s.circleM, color: s.look.circle, fillColor: s.look.circle, fillOpacity: 0.16, weight: 2, dashArray: '2 7', lineCap: 'round' }).addTo(map);
    }
    if (!same('markers', s.markers)) build();
    if (!same('selected', s.selected)) {
      mark();
      var chosen = s.markers.find(function (m) { return m.id === s.selected; });
      if (chosen) map.panInside(chosen.at, { paddingTopLeft: [40, 90], paddingBottomRight: [40, 250] });
    }
    map.off('click');
    map.on('click', function (e) { if (s.editable) moved(e.latlng); else if (s.selected) post({ type: 'marker', id: null }); });
  };

  fetch('${STREETS}').then(function (r) { return r.json(); }).then(function (json) {
    plain = json;
    if (scene) layStreets();
  }).catch(function () { post({ type: 'noStreets' }); });
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
