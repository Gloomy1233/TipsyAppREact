import { Linking, Platform } from "react-native";
import type { EventLocation } from "@/types/models";

/** Opens the phone's own maps app at the door, or the web when there is none. */
export async function openDirections({ address, exact, city }: EventLocation): Promise<void> {
  const at = exact ? `${exact.latitude},${exact.longitude}` : null;
  const words = encodeURIComponent([address, city].filter(Boolean).join(", "));
  const web = `https://www.google.com/maps/dir/?api=1&destination=${at ?? words}`;
  const own = Platform.select({
    ios: at ? `maps:0,0?daddr=${at}` : `maps:0,0?daddr=${words}`,
    android: at ? `geo:${at}?q=${at}(${words})` : `geo:0,0?q=${words}`,
    default: web,
  });
  try {
    await Linking.openURL(own);
  } catch {
    // No maps app on this phone.
    await Linking.openURL(web);
  }
}
