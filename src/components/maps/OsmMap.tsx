import React, { useMemo, useRef } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { GeoPointLite } from "@/types/models";

type MarkerInput = {
  id: string;
  latitude: number;
  longitude: number;
  /** Optional emoji / short label shown on the pin */
  label?: string;
};

type Props = {
  center: GeoPointLite;
  /** Interactive pin for create-event / pickers */
  pin?: GeoPointLite;
  onPinChange?: (coords: GeoPointLite) => void;
  /** Read-only markers (explore / event detail) */
  markers?: MarkerInput[];
  onMarkerPress?: (id: string) => void;
  /** Approx privacy circle radius in meters */
  circleRadiusM?: number;
  className?: string;
  style?: object;
};

/**
 * Free OpenStreetMap + Leaflet map in a WebView — no Google Maps API key.
 * Dark “nightlife” tiles via CartoDB Dark Matter.
 */
export function OsmMap({
  center,
  pin,
  onPinChange,
  markers = [],
  onMarkerPress,
  circleRadiusM,
  style,
}: Props) {
  const webRef = useRef<WebView>(null);
  const interactive = Boolean(onPinChange);
  const markersKey = JSON.stringify(markers);
  const pinLatitude = pin?.latitude;
  const pinLongitude = pin?.longitude;

  const html = useMemo(
    () => buildHtml({
      center,
      pin,
      markers,
      circleRadiusM,
      interactive,
    }),
    // Rebuild when structural inputs change; pin moves via inject below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [center.latitude, center.longitude, interactive, circleRadiusM, markersKey],
  );

  // Keep pin in sync when parent updates from address search
  React.useEffect(() => {
    if (pinLatitude == null || pinLongitude == null || !interactive) return;
    webRef.current?.injectJavaScript(
      `window.setPin && window.setPin(${pinLatitude}, ${pinLongitude}); true;`,
    );
  }, [pinLatitude, pinLongitude, interactive]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(e.nativeEvent.data) as {
        type: string;
        latitude?: number;
        longitude?: number;
        id?: string;
      };
      if (
        data.type === "pin" &&
        data.latitude != null &&
        data.longitude != null
      ) {
        onPinChange?.({
          latitude: data.latitude,
          longitude: data.longitude,
        });
      }
      if (data.type === "marker" && data.id) {
        onMarkerPress?.(data.id);
      }
    } catch {
      /* ignore */
    }
  };

  return (
    <View className="flex-1 overflow-hidden" style={style}>
      <WebView
        ref={webRef}
        originWhitelist={["*"]}
        source={{ html }}
        onMessage={onMessage}
        style={{ flex: 1, backgroundColor: "#0A0A14" }}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
      />
    </View>
  );
}

function buildHtml(opts: {
  center: GeoPointLite;
  pin?: GeoPointLite;
  markers: MarkerInput[];
  circleRadiusM?: number;
  interactive: boolean;
}) {
  const { center, pin, markers, circleRadiusM, interactive } = opts;
  const start = pin ?? center;
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin:0; padding:0; height:100%; background:#0A0A14; }
    .leaflet-control-attribution { background: rgba(10,10,20,.7) !important; color:#8a8aa3 !important; }
    .leaflet-control-attribution a { color:#a78bfa !important; }
    .tipsy-pin {
      width: 18px; height: 18px; border-radius: 50%;
      background: #8B5CF6; border: 3px solid #fff;
      box-shadow: 0 2px 10px rgba(139,92,246,.7);
    }
    .tipsy-marker {
      min-width: 36px; height: 36px; border-radius: 18px;
      background: #131320; border: 2px solid #fff;
      display:flex; align-items:center; justify-content:center;
      font-size: 16px; box-shadow: 0 4px 14px rgba(0,0,0,.45);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: ${interactive ? "true" : "false"}, attributionControl: true })
      .setView([${start.latitude}, ${start.longitude}], ${interactive ? 15 : 13});
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap &copy; CARTO'
    }).addTo(map);

    const pinIcon = L.divIcon({ className: '', html: '<div class="tipsy-pin"></div>', iconSize: [18,18], iconAnchor: [9,9] });
    let pinMarker = null;

    function post(payload) {
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload));
    }

    window.setPin = function(lat, lng) {
      if (!pinMarker) {
        pinMarker = L.marker([lat, lng], { icon: pinIcon, draggable: ${interactive} }).addTo(map);
        if (${interactive}) {
          pinMarker.on('dragend', function() {
            const p = pinMarker.getLatLng();
            post({ type: 'pin', latitude: p.lat, longitude: p.lng });
          });
        }
      } else {
        pinMarker.setLatLng([lat, lng]);
      }
      map.panTo([lat, lng]);
    };

    ${
      interactive
        ? `
    window.setPin(${start.latitude}, ${start.longitude});
    map.on('click', function(e) {
      window.setPin(e.latlng.lat, e.latlng.lng);
      post({ type: 'pin', latitude: e.latlng.lat, longitude: e.latlng.lng });
    });
    `
        : pin
          ? `window.setPin(${pin.latitude}, ${pin.longitude});`
          : ""
    }

    ${
      circleRadiusM
        ? `L.circle([${center.latitude}, ${center.longitude}], {
            radius: ${circleRadiusM},
            color: '#8B5CF6',
            fillColor: '#8B5CF6',
            fillOpacity: 0.15,
            weight: 2
          }).addTo(map);`
        : ""
    }

    const markers = ${JSON.stringify(markers)};
    markers.forEach(function(m) {
      const icon = L.divIcon({
        className: '',
        html: '<div class="tipsy-marker">' + (m.label || '🎉') + '</div>',
        iconSize: [36,36],
        iconAnchor: [18,18]
      });
      L.marker([m.latitude, m.longitude], { icon })
        .addTo(map)
        .on('click', function() { post({ type: 'marker', id: m.id }); });
    });
  </script>
</body>
</html>`;
}
