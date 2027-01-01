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
  glCss: [
    "maplibre-gl@4.7.1/dist/maplibre-gl.css",
    "sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V",
  ],
  gl: [
    "maplibre-gl@4.7.1/dist/maplibre-gl.js",
    "sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj",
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
  me: string;
  /** The Material look: round pins in place of doors, and filled signs on its own grid. */
  flat: boolean;
};

export interface MapScene {
  look: MapLook;
  /** Latitude first, like everywhere in the app. */
  center: [number, number];
  zoom: number;
  /** One more, and the map goes back to its center. */
  returns: number;
  /** Where this person stands. */
  me: [number, number] | null;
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
  /** What lies over the lower edge, so the open door stays above it. */
  below: number;
}

export const MAP_PAGE = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<script>
function post(m) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
// Asked for right away, so the streets are on their way while the libraries load.
function askStreets() { return fetch('${STREETS}').then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
var streetStyle = askStreets();
streetStyle.catch(function () {});
</script>
${style(LIBRARIES.glCss)}
${script(LIBRARIES.gl)}
<style>
html, body, #map { margin: 0; height: 100%; background: transparent; }
* { -webkit-tap-highlight-color: transparent; }
.maplibregl-marker { outline: none; }
.come { animation: come .22s cubic-bezier(.23,1,.32,1); transform-origin: 50% 100%; }
@keyframes come { from { opacity: 0; transform: scale(.7); } }
.me { width: 18px; height: 18px; box-sizing: border-box; border-radius: 50%; background: var(--me); border: 3px solid var(--edge); }
.me::after { content: ""; position: absolute; inset: -11px; border-radius: 50%; background: var(--me); opacity: .26; }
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
/* Material: round pins with a point, and circles with a number. */
.flat .door { width: 44px; height: 52px; }
.flat .door::before, .flat .room, .flat .windows { display: none; }
.flat .leaf { inset: 0 0 8px; border-radius: 50%; border: 2px solid var(--edge); box-shadow: 0 2px 5px var(--shade); align-items: center; }
.flat .leaf::after { right: auto; left: 50%; top: auto; bottom: -7px; width: 0; height: 0; margin-left: -7px; border-radius: 0; background: none; border: 7px solid transparent; border-bottom: 0; border-top-color: var(--edge); }
.flat .door svg { width: 24px; height: 24px; margin: 0; fill: var(--ink); stroke: none; }
.flat .on .leaf { transform: none; border-color: var(--me); }
.flat .live .leaf { border-color: var(--me); }
.flat .block { width: 44px; height: 44px; border-radius: 50%; border-width: 2px; justify-content: center; font-weight: 500; box-shadow: 0 2px 5px var(--shade); }
.flat .on .block { border-color: var(--me); }
@media (prefers-reduced-motion: reduce) { .door, .leaf { transition: none; } .come { animation: none; } }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  if (!window.maplibregl) return;
  var GL = window.maplibregl, NOTHING = { version: 8, sources: {}, layers: [] };
  var map;
  try {
    map = new GL.Map({
      container: 'map', style: NOTHING, center: [0, 0], zoom: 1, maxZoom: 18, fadeDuration: 150,
      attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
    });
    map.touchZoomRotate.disableRotation();
  } catch (e) { return post({ type: 'failed' }); }
  var scene = null, plain = null, pin = null, me = null, last = {}, placed = false, step = null;
  var shown = {}; // What stands on the map, by the parties in it.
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
  function ll(at) { return [at[1], at[0]]; }
  function moved(at) { post({ type: 'pin', latitude: at.lat, longitude: at.lng }); }

  // The free street style in Tipsy's own paint, with the circle around a hidden address on top.
  function streets() {
    var c = scene.look, s = plain ? JSON.parse(JSON.stringify(plain)) : { version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: {} }] };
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
    if (scene.circleM) {
      s.sources.around = { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring(scene.center, scene.circleM)] } } };
      s.layers.push({ id: 'around', type: 'fill', source: 'around', paint: { 'fill-color': c.circle, 'fill-opacity': 0.16 } });
      s.layers.push({ id: 'edge', type: 'line', source: 'around', layout: { 'line-cap': 'round' }, paint: { 'line-color': c.circle, 'line-width': 2, 'line-dasharray': [1, 3] } });
    }
    return s;
  }
  function ring(at, meters) {
    var points = [], lat = meters / 111320, lng = lat / Math.cos(at[0] * Math.PI / 180);
    for (var i = 0; i <= 64; i++) points.push([at[1] + lng * Math.cos(i * Math.PI / 32), at[0] + lat * Math.sin(i * Math.PI / 32)]);
    return points;
  }

  function sign(d, parent) {
    var svg = document.createElementNS(SVG, 'svg'), line = document.createElementNS(SVG, 'path');
    svg.setAttribute('viewBox', scene.look.flat ? '0 -960 960 960' : '0 0 24 24');
    line.setAttribute('d', d);
    svg.appendChild(line);
    parent.appendChild(svg);
  }
  function door(m) {
    var e = el('door' + (m.live ? ' live' : ''));
    sign(m.sign, el('room', e));
    var leaf = el('leaf', e);
    leaf.style.background = m.paint;
    sign(m.sign, leaf);
    return e;
  }
  function building(all) {
    var e = el('block'), windows = el('windows', e);
    for (var i = 0; i < 6; i++) windows.appendChild(document.createElement('i')).className = i < all.length ? 'lit' : '';
    e.appendChild(document.createTextNode(String(all.length)));
    return e;
  }
  function place(at, what, name, tap) {
    // The map moves the outer one, so what's in it is free to grow and turn.
    var box = el('');
    el('come', box).appendChild(what);
    var marker = new GL.Marker({ element: box, anchor: 'bottom' }).setLngLat(at).addTo(map);
    box.setAttribute('role', 'button');
    box.setAttribute('aria-label', name);
    box.addEventListener('click', function (e) { e.stopPropagation(); tap(); });
    return marker;
  }
  function world(at, zoom) {
    var size = 512 * Math.pow(2, zoom), sin = Math.sin(at[0] * Math.PI / 180);
    return [(at[1] / 360 + 0.5) * size, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size];
  }

  // Parties whose doors would overlap share a building, with a lit window for
  // each. Only what changed is touched, so nothing blinks.
  function build() {
    var zoom = map.getZoom(), groups = [], now = {};
    scene.markers.forEach(function (m) {
      var p = world(m.at, zoom);
      var near = zoom < 16 && groups.find(function (g) { return Math.abs(g.p[0] - p[0]) < 42 && Math.abs(g.p[1] - p[1]) < 50; });
      if (near) near.all.push(m); else groups.push({ p: p, all: [m] });
    });
    groups.forEach(function (g) {
      var key = JSON.stringify(g.all.length > 1 ? g.all.map(function (m) { return [m.id, m.at]; }) : g.all[0]);
      now[key] = shown[key] || { all: g.all, marker: g.all.length > 1 ? many(g.all) : one(g.all[0]) };
      delete shown[key];
    });
    Object.keys(shown).forEach(function (key) { shown[key].marker.remove(); });
    shown = now;
    mark();
  }
  function one(m) { return place(ll(m.at), door(m), m.name, function () { post({ type: 'marker', id: m.id }); }); }
  function many(all) {
    var spots = new GL.LngLatBounds();
    all.forEach(function (m) { spots.extend(ll(m.at)); });
    return place(spots.getCenter(), building(all), all.length + ' parties here. Zoom in', function () {
      var to = map.cameraForBounds(spots, { padding: { top: 90, bottom: scene.below + 40, left: 60, right: 60 }, maxZoom: 16 });
      map.easeTo({ center: to ? to.center : spots.getCenter(), zoom: Math.max(to ? to.zoom : 0, map.getZoom() + 1), duration: 450 });
    });
  }
  function mark() {
    Object.keys(shown).forEach(function (key) {
      var s = shown[key], on = s.all.some(function (m) { return m.id === scene.selected; }), e = s.marker.getElement();
      e.classList.toggle('on', on);
      e.style.zIndex = on ? 2 : '';
    });
  }
  function keepInSight(at) {
    var p = map.project(ll(at)), box = map.getContainer(), side = 40, low = box.clientHeight - scene.below - 20;
    var x = p.x < side ? p.x - side : p.x > box.clientWidth - side ? p.x - box.clientWidth + side : 0;
    var y = p.y < 110 ? p.y - 110 : p.y > low ? p.y - low : 0;
    if (x || y) map.panBy([x, y], { duration: 350 });
  }
  // While zooming too, in half steps, so buildings open up under your fingers.
  map.on('zoom', function () {
    var at = Math.round(map.getZoom() * 2);
    if (scene && at !== step) { step = at; build(); }
  });
  map.on('click', function (e) {
    if (!scene) return;
    if (scene.editable) moved(e.lngLat);
    else if (scene.selected) post({ type: 'marker', id: null });
  });

  window.draw = function (s) {
    scene = s;
    if (!same('look', s.look)) {
      var root = document.documentElement.style;
      ['ink', 'edge', 'light', 'block', 'pin', 'shade', 'me'].forEach(function (k) { root.setProperty('--' + k, s.look[k]); });
      document.body.style.background = s.look.ground;
      document.body.className = s.look.flat ? 'flat' : '';
      // The signs are drawn again with the new look.
      last.markers = null;
      last.streets = null;
    }
    if (!same('center', [s.center, s.zoom, s.returns])) {
      if (placed) map.easeTo({ center: ll(s.center), zoom: s.zoom, duration: 500 });
      else map.jumpTo({ center: ll(s.center), zoom: s.zoom });
      placed = true;
    }
    if (!same('streets', [!!plain, s.circleM, s.circleM && s.center])) map.setStyle(streets());
    if (!same('me', s.me)) {
      if (me) me.remove();
      me = s.me && new GL.Marker({ element: el('me') }).setLngLat(ll(s.me)).addTo(map);
    }
    if (!same('pin', s.pin)) {
      if (pin && !s.pin) { pin.remove(); pin = null; }
      if (s.pin && !pin) {
        var box = el('pin'), e = el('door', box);
        el('room', e);
        el('leaf', e);
        pin = new GL.Marker({ element: box, anchor: 'bottom', draggable: s.editable }).setLngLat(ll(s.pin)).addTo(map);
        box.addEventListener('click', function (e) { e.stopPropagation(); });
        pin.on('dragend', function () { moved(pin.getLngLat()); });
      } else if (s.pin) pin.setLngLat(ll(s.pin));
      if (s.pin) keepInSight(s.pin);
    }
    if (!same('markers', s.markers)) build();
    if (!same('selected', s.selected)) {
      mark();
      var chosen = s.markers.find(function (m) { return m.id === s.selected; });
      if (chosen) keepInSight(chosen.at);
    }
  };

  // Without the streets the doors still work. They are asked for again, a few times and ever later.
  var tries = 0, again = null;
  function arrive(style) {
    style.then(function (json) {
      plain = json;
      if (scene) window.draw(scene);
    }).catch(later);
  }
  function later() {
    if (again || tries > 5) return;
    again = setTimeout(function () {
      again = null;
      if (!plain) arrive(askStreets());
      else if (scene) map.setStyle(streets(), { diff: false });
    }, 2000 * Math.pow(2, tries++));
  }
  // A piece of the street map that didn't come. The page itself never asks twice.
  map.on('error', function (e) { if (e.tile || e.sourceId) later(); });
  arrive(streetStyle);
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
