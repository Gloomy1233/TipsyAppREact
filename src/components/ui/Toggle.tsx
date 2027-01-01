import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { duration, ease } from "@/theme/motion";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";

/** On or off, drawn. The row around it is what you tap and what is read out. */
export function Toggle({ value }: { value: boolean }) {
  const { palette } = useTheme();
  const material = useMaterial();
  const reduced = useReducedMotion();
  const t = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    t.set(reduced ? Number(value) : withTiming(Number(value), { duration: duration.quick, easing: ease.out }));
  }, [value, reduced, t]);

  const on = material ? palette.jobs.action.fill : palette.mark.pistachio;
  const knob = material ? palette.jobs.action.on : palette.isDark ? palette.onPaint : palette.surface;
  const offKnob = material ? palette.lineStrong : palette.isDark ? palette.inkDim : palette.surface;
  const offTrack = material ? palette.sunken : palette.lineStrong;
  const offRim = material ? palette.lineStrong : offTrack;
  // Material's knob grows as it arrives, the other looks keep theirs.
  const small = material ? 16 / 24 : 1;

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.get(), [0, 1], [offTrack, on]),
    borderColor: interpolateColor(t.get(), [0, 1], [offRim, on]),
  }));
  const thumb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.get(), [0, 1], [offKnob, knob]),
    transform: [{ translateX: interpolate(t.get(), [0, 1], [2, 22]) }, { scale: interpolate(t.get(), [0, 1], [small, 1]) }],
  }));

  return (
    <Animated.View
      style={[{ width: 52, height: 32, borderRadius: 16, borderWidth: 2, justifyContent: "center" }, track]}
    >
      <Animated.View
        style={[{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" }, thumb]}
      >
        {material && value ? (
          <View>
            <Icon name="check" size={16} color={palette.jobs.action.fill} />
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
