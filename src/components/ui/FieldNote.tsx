import React from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";

/** Under a field: what is wrong, or else a hint. */
export function FieldNote({ error, hint }: { error?: string; hint?: string }) {
  const { palette } = useTheme();
  if (error) {
    return (
      <View accessibilityLiveRegion="polite" className="flex-row items-center gap-1.5">
        <Icon name="alert" size={16} color={palette.danger} paint={null} />
        <AppText variant="caption" className="flex-1 text-danger">
          {error}
        </AppText>
      </View>
    );
  }
  return hint ? <AppText variant="caption">{hint}</AppText> : null;
}
