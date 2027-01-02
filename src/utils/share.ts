import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";

/**
 * Hands words to another app. A browser that has no way to do that gets them on
 * the clipboard. Whoever closes the list of apps without picking one made no mistake.
 */
export async function shareText(message: string): Promise<"shared" | "copied" | "closed"> {
  if (Platform.OS !== "web") {
    const { action } = await Share.share({ message });
    return action === Share.dismissedAction ? "closed" : "shared";
  }
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text: message });
      return "shared";
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return "closed";
      // Not allowed here, such as in a frame: the clipboard is left.
    }
  }
  await Clipboard.setStringAsync(message);
  return "copied";
}
