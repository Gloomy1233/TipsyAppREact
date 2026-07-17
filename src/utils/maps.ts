import Constants from "expo-constants";

/**
 * Expo Go ships a Maps key; EAS preview/production builds need
 * EXPO_PUBLIC_GOOGLE_MAPS_API_KEY (see app.config.js).
 * Mounting MapView without a key can native-crash Android release builds.
 */
export function canUseGoogleMaps(): boolean {
  if (Constants.appOwnership === "expo") return true;
  const fromExtra = (Constants.expoConfig?.extra as { googleMapsApiKey?: string } | undefined)
    ?.googleMapsApiKey;
  const fromEnv = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  return Boolean(fromExtra || fromEnv);
}
