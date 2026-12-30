import React from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { AppText } from "@/components/ui";
import { copy } from "@/copy";
import { qrPath } from "@/utils/liftNote";

/** The note as it hangs in the lift. Paper is white by day and night, and a camera needs it so. */
export function LiftPaper({ until, url }: { until: string; url: string | null }) {
  const code = url ? qrPath(url) : null;
  return (
    <View className="items-center gap-4 rounded-lg bg-white p-6">
      {[copy.liftNote.greek(until), copy.liftNote.english(until)].map(({ lang, music, tooLoud }) => (
        <View key={lang} className="gap-1" accessibilityLanguage={lang}>
          <AppText variant="heading" className="text-center text-black">
            {music}
          </AppText>
          <AppText variant="caption" className="text-center text-black">
            {tooLoud}
          </AppText>
        </View>
      ))}
      {code ? (
        <View accessible accessibilityRole="image" accessibilityLabel={copy.liftNote.theCode}>
          <Svg width={180} height={180} viewBox={`0 0 ${code.size} ${code.size}`}>
            <Path d={code.d} fill="black" />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}
