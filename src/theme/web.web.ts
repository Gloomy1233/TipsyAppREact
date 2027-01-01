/** What a browser needs and a phone already has: Roboto for the Material look, a pointer, a keyboard. */
import "./web.css";
import { useFonts } from "expo-font";
import { Roboto_400Regular } from "@expo-google-fonts/roboto/400Regular";
import { Roboto_500Medium } from "@expo-google-fonts/roboto/500Medium";
import { Roboto_900Black } from "@expo-google-fonts/roboto/900Black";

/** Under the names Android gives them, so the palette asks for the same on both. */
export const useBrowserFonts = () =>
  useFonts({
    Roboto: Roboto_400Regular,
    "sans-serif-medium": Roboto_500Medium,
    "sans-serif-black": Roboto_900Black,
  });
