/**
 * Nightlife map skin aligned with Tipsy dark tokens
 * (app #0A0A14, surface #131320, brand #8B5CF6).
 * Applied via MapView `customMapStyle` (Google Maps; ignored on Apple Maps).
 */
export const nightlifeMapStyle: Array<Record<string, unknown>> = [
  { elementType: "geometry", stylers: [{ color: "#12121F" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8A8AA8" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0A0A14" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  {
    featureType: "administrative",
    elementType: "geometry.stroke",
    stylers: [{ color: "#2A2A42" }],
  },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#A0A0BA" }],
  },
  {
    featureType: "poi",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#101820" }, { visibility: "simplified" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#1E1E32" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#0A0A14" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#2A2440" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#8B5CF6" }, { lightness: -40 }],
  },
  {
    featureType: "road.arterial",
    elementType: "labels.text.fill",
    stylers: [{ color: "#7C7C96" }],
  },
  {
    featureType: "transit",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#07070F" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#3D3D55" }],
  },
];
