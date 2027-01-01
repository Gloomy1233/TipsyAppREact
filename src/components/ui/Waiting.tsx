import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { copy } from "@/copy";
import { cn } from "@/utils/cn";
import { goBack } from "@/utils/goBack";
import { IconButton } from "./IconButton";

/** A page without a header of its own, while it loads. However long that takes, there is a way back. */
export function Waiting({ label, className, children }: { label: string; className?: string; children?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    // Its own view: Android would keep the label on the loaded screen, and read out nothing else.
    <View key="loading" className="flex-1 bg-app">
      <View accessible accessibilityLabel={label} className={cn("flex-1", className)}>
        {children}
      </View>
      <View className="absolute left-4" style={{ top: insets.top + 6 }}>
        <IconButton icon="back" label={copy.common.back} onPress={goBack} />
      </View>
    </View>
  );
}
