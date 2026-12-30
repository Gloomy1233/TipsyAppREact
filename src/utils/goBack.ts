import { router } from "expo-router";

/** Back, or Home for a screen that was opened from a link or a notification. */
export const goBack = (): void => {
  if (router.canGoBack()) router.back();
  else router.replace("/");
};
