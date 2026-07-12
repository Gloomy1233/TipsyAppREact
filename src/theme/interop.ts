/**
 * Registers className support (NativeWind cssInterop) for third-party
 * components. Imported once from the root layout.
 */
import { cssInterop } from "nativewind";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { FlashList } from "@shopify/flash-list";

cssInterop(Image, { className: "style" });
cssInterop(LinearGradient, { className: "style" });
cssInterop(BlurView, { className: "style" });
cssInterop(FlashList, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
