import React, { useState } from "react";
import { View } from "react-native";
import { useFrame } from "@/hooks/useFrame";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { paintOf } from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { photoShade } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";

/** Behind the top of a party's chat: its photo, dark enough for white words. */
export function PartyWall({ photoUrl, seed, children }: { photoUrl: string | null; seed?: string; children: React.ReactNode }) {
  const [height, setHeight] = useState(0);
  const { width } = useFrame();
  return (
    <View className="overflow-hidden rounded-b-xl" onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <ClockBar style="light" />
      <View className="absolute inset-0">
        {height ? <PartyPhoto seed={seed} coverUrl={photoUrl} width={width} height={height} /> : null}
        <View className="absolute inset-0" style={{ backgroundColor: photoShade.half }} />
      </View>
      {children}
    </View>
  );
}

/** Behind the top of a chat with one person: their own color, the one their circle has. */
export function PersonWall({ name, children }: { name: string; children: React.ReactNode }) {
  const { palette } = useTheme();
  return (
    <View className="rounded-b-xl" style={{ backgroundColor: palette.wash[paintOf(name)] }}>
      {children}
    </View>
  );
}
