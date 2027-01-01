/**
 * Registers className support (NativeWind cssInterop) for third-party
 * components. Imported once from the root layout.
 */
import { Platform } from "react-native";
import { cssInterop } from "nativewind";
import Animated from "react-native-reanimated";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { FlashList } from "@shopify/flash-list";

cssInterop(Image, { className: "style" });
cssInterop(LinearGradient, { className: "style" });
cssInterop(FlashList, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});

// Browsers only: there Reanimated's views don't pass their classes on by themselves.
if (Platform.OS === "web") {
  cssInterop(Animated.View, { className: "style" });
  cssInterop(Animated.ScrollView, { className: "style", contentContainerClassName: "contentContainerStyle" });
}
