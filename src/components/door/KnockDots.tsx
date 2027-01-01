import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { SILENT } from "@/hooks/useKnock";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";
import { cleanKnock, spacesOf } from "@/utils/knock";

function Dot({ i, at, size, space }: { i: number; at: SharedValue<number>; size: number; space: number }) {
  const { palette } = useTheme();
  const material = useMaterial();
  const style = useAnimatedStyle(() => ({
    opacity: at.get() === SILENT || i <= at.get() ? 1 : 0.25,
    transform: [{ scale: i === at.get() ? 1.4 : 1 }],
  }));
  return (
    <Animated.View
      testID="knock-dot"
      style={[
        { marginLeft: space, width: size, height: material ? size * 2 : size, borderRadius: size, backgroundColor: material ? palette.brand : palette.ink },
        style,
      ]}
    />
  );
}

/** A knock as a row of dots, spaced like its rhythm. They light up as it plays. */
export function KnockDots({
  knock,
  at,
  width = 160,
  size = 8,
  label,
  style,
}: {
  knock: number[];
  /** Of the player, if it can be played here. */
  at?: SharedValue<number>;
  /** Of the longest knock there can be. */
  width?: number;
  size?: number;
  /** Left out where something around it says how many. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const still = useSharedValue(SILENT);
  const spaces = [0, ...spacesOf(cleanKnock(knock) ?? [], width, size)];
  return (
    <View
      accessible={!!label}
      accessibilityLabel={label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
      accessibilityElementsHidden={!label}
      style={[{ flexDirection: "row", alignItems: "center", height: size * 2 }, style]}
    >
      {spaces.map((space, i) => (
        <Dot key={i} i={i} at={at ?? still} size={size} space={space} />
      ))}
    </View>
  );
}
