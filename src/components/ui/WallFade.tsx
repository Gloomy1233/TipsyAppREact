import React from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { alpha } from "@/theme/palette";

export interface WallFadeProps {
  /** What the photo melts into: a wall or a stage from the palette. */
  color: string;
  /** Where the wall is. */
  side?: "top" | "bottom";
  /** How solid the wall is at its edge. */
  strength?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Where a photo melts into the wall. It fades to the color that stands beside
 * it and never to grey or black, so a pastel page stays pastel.
 */
export function WallFade({ color, side = "bottom", strength = 1, style }: WallFadeProps) {
  // Slow at first, then firm: a straight fade leaves a line where it begins.
  const steps = [0, 0.18, 0.6, 0.92, 1].map((s) => alpha(color, s * strength)) as [string, string, ...string[]];
  return (
    <LinearGradient
      pointerEvents="none"
      colors={side === "top" ? ([...steps].reverse() as typeof steps) : steps}
      locations={side === "top" ? [0, 0.18, 0.45, 0.75, 1] : [0, 0.25, 0.55, 0.82, 1]}
      // Made one here: in a browser `bottom: undefined` wouldn't take the edge away.
      style={StyleSheet.flatten([StyleSheet.absoluteFillObject, style])}
    />
  );
}
