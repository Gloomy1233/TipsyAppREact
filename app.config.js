/**
 * Dynamic Expo config — merges app.json with secrets from env.
 * Google Maps key is required for MapView in EAS release/preview builds
 * (Expo Go ships its own key).
 */
module.exports = ({ config }) => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

  return {
    ...config,
    android: {
      ...config.android,
      config: {
        ...(config.android?.config ?? {}),
        ...(googleMapsApiKey
          ? { googleMaps: { apiKey: googleMapsApiKey } }
          : {}),
      },
    },
    ios: {
      ...config.ios,
      config: {
        ...(config.ios?.config ?? {}),
        ...(googleMapsApiKey ? { googleMapsApiKey } : {}),
      },
    },
    plugins: [
      ...(config.plugins ?? []),
      ...(googleMapsApiKey
        ? [
            [
              "react-native-maps",
              {
                androidGoogleMapsApiKey: googleMapsApiKey,
              },
            ],
          ]
        : []),
    ],
    extra: {
      ...(config.extra ?? {}),
      googleMapsApiKey,
    },
  };
};
