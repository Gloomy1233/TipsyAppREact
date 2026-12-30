import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { AppText } from "@/components/ui/AppText";
import { duration, ease } from "@/theme/motion";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";

const SHAFT = 64;
/** How far it goes into the lock. */
const IN = 16;

/**
 * A key with somebody's name on it, in front of its lock. Not cut yet, it is
 * only an outline. When it turns, it slides in and goes round once, as the
 * locks of Athens do. For the eye only: the words beside it say the same.
 */
export function NameKey({ name, cut, turning = false }: { name: string; cut: boolean; turning?: boolean }) {
  const { palette } = useTheme();
  const glow = useGlow();
  const reduced = useReducedMotion();
  const slid = useSharedValue(0);
  const turned = useSharedValue(0);

  useEffect(() => {
    if (!turning || reduced) {
      slid.set(0);
      turned.set(0);
      return;
    }
    slid.set(withTiming(1, { duration: duration.quick, easing: ease.out }));
    turned.set(withDelay(duration.quick, withTiming(1, { duration: duration.door, easing: ease.inOut })));
  }, [turning, reduced, slid, turned]);

  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 600 }, { translateX: slid.get() * IN }, { rotateX: `${turned.get() * 360}deg` }],
  }));

  const line = cut ? palette.onPaint : palette.inkFaint;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="flex-row items-center self-start"
      style={{ maxWidth: "100%" }}
    >
      <Animated.View className="shrink flex-row items-center" style={style}>
        <View
          className={cn(
            "min-h-[44px] shrink flex-row items-center gap-2.5 rounded-inner border-2 py-1 pl-3 pr-3.5",
            !cut && "border-dashed",
          )}
          style={[
            { borderColor: line, backgroundColor: cut ? palette.paint.honey : "transparent" },
            cut && glow("honey", 8),
          ]}
        >
          {/* Where the ring goes through. */}
          <View
            className="h-2.5 w-2.5 rounded-full border-2"
            style={{ borderColor: line, backgroundColor: cut ? palette.surface : "transparent" }}
          />
          <AppText
            variant="heading"
            maxFontSizeMultiplier={1.3}
            numberOfLines={1}
            className={cn("shrink", cut ? "text-on-paint" : "text-ink-dim")}
          >
            {name}
          </AppText>
        </View>
        <Svg width={SHAFT} height={36} viewBox="0 0 64 36" style={{ marginLeft: -2 }}>
          <Path
            d={cut ? "M1 12H57L63 17L58 22H54V30H48V25H43V30H36V22H1" : "M1 12H57L63 17L58 22H1"}
            fill={cut ? palette.paint.honey : "none"}
            stroke={line}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeDasharray={cut ? undefined : "4 4"}
          />
        </Svg>
      </Animated.View>
      <Svg width={28} height={48} viewBox="0 0 28 48" style={{ marginLeft: 6 }}>
        <Path d="M6 1H22A5 5 0 0 1 27 6V42A5 5 0 0 1 22 47H6A5 5 0 0 1 1 42V6A5 5 0 0 1 6 1z" fill={palette.ink} />
        <Circle cx={14} cy={20} r={4.5} fill={palette.surface} />
        <Path d="M12.300 21H15.700L17.500 34H10.500z" fill={palette.surface} />
      </Svg>
    </View>
  );
}
