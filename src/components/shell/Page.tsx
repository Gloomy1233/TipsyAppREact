import React from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { FrameWidth, useFrame, useNav } from "@/hooks/useFrame";
import { palettes } from "@/theme/palette";
import { useNightTheme, useTheme } from "@/theme/ThemeProvider";

/** How wide each page gets in a browser. What isn't here is for reading and filling in, and gets a column. */
const COLUMN = 720;
const ROOM: Record<string, number> = {
  // These have columns of their own.
  "(tabs)": Infinity,
  "(auth)": Infinity,
  "chat/[id]": Infinity,
  "event/[id]/index": Infinity,
  welcome: Infinity,
  gallery: Infinity,
  // Pictures and numbers use the space.
  "event/[id]/album": 1120,
  "media/[id]": 880,
  dashboard: 880,
  // A few fields, and one button.
  look: 560,
  login: 480,
  register: 480,
};
/** Without the places at the side: for the party itself, on a wall as dark as the page. */
const ALONE = /^(event\/\[id\]\/(live|games|meet|sign|slip-out|clips)|story\/|clips$)/;
/** One picture as tall as the window, and as wide as a phone held next to it. */
const isTall = (name: string) => /^(story\/\[ownerId\]|clips|event\/\[id\]\/clips)$/.test(name);

/** In a browser, the column a page stands in. On a phone, nothing. */
export function Page({ name, children }: { name: string; children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const nav = useNav();
  const around = useFrame().width;
  const { look, palette } = useTheme();
  const night = useNightTheme();
  if (Platform.OS !== "web") return <>{children}</>;

  const alone = ALONE.test(name);
  // A page within a page has the room that one gives it.
  const stage = Math.min(around, alone ? width : width - nav.width);
  const room = isTall(name) ? Math.max(360, Math.round(height * 0.6)) : (ROOM[name] ?? COLUMN);
  const wide = Math.min(stage, room);
  const wall = name.startsWith("story/") || isTall(name) ? "black" : alone ? palettes[look][night].app : palette.app;
  return (
    <FrameWidth width={wide}>
      <View className="flex-1 items-center" style={{ backgroundColor: wall }}>
        <View className="w-full flex-1" style={{ maxWidth: wide }}>
          {children}
        </View>
      </View>
    </FrameWidth>
  );
}

/** Whether the page in front has the browser to itself. */
export const standsAlone = (path: string) => /^\/(event\/[^/]+\/(live|games|meet|sign|slip-out|clips)|story\/|clips$)/.test(path);
