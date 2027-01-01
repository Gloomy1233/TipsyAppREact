import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Modal,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { duration, ease, spring } from "@/theme/motion";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { MEDIUM } from "@/hooks/useFrame";
import { useModalVars, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  /** Once it is off the screen. The moment to open something else. */
  onClosed?: () => void;
  children: React.ReactNode;
  /** Extra classes for the sheet body. */
  className?: string;
  /** What it is for, read out when it opens. */
  label?: string;
  /** Disable drag-to-close (e.g. while submitting). */
  locked?: boolean;
}

/**
 * Bottom sheet: comes up from the floor, and goes back down with a flick of its
 * handle, a tap beside it or the back button. Content sizes itself. If it can be
 * long, put it in a scroll view with `shrink`.
 */
export function Sheet({
  visible,
  onClose,
  onClosed,
  children,
  className,
  label,
  locked = false,
}: SheetProps) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  // In the middle of a wide browser window there is no floor to come up from.
  const floats = Platform.OS === "web" && screenW >= MEDIUM;
  const vars = useModalVars();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const { palette } = useTheme();
  const [mounted, setMounted] = useState(visible);
  const reduced = useReducedMotion();
  const translateY = useSharedValue(screenH);
  const backdrop = useSharedValue(0);

  const closed = useRef(onClosed);
  closed.current = onClosed;
  const finishClose = useCallback(() => {
    setMounted(false);
    closed.current?.();
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      // next frame so the modal is mounted before animating
      requestAnimationFrame(() => {
        // Without movement it fades in where it belongs.
        translateY.set(reduced ? 0 : withSpring(0, spring.firm));
        backdrop.set(withTiming(1, { duration: duration.quick }));
      });
    } else if (mounted) {
      backdrop.set(withTiming(0, { duration: duration.quick }));
      translateY.set(
        withTiming(screenH, { duration: duration.room, easing: ease.out }, (done) => {
          if (done) scheduleOnRN(finishClose);
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!mounted) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [mounted, onClose]);

  const pan = Gesture.Pan()
    .enabled(!locked)
    .onUpdate((e) => {
      // Pulled up, it gives a little and no more.
      translateY.set(e.translationY > 0 ? e.translationY : e.translationY / 8);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        scheduleOnRN(onClose);
      } else {
        translateY.set(withSpring(0, { ...spring.settle, velocity: e.velocityY }));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: reduced ? backdrop.get() : 1,
    transform: [{ translateY: translateY.get() }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.get(),
  }));

  if (!mounted) return null;

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* A Modal is its own window: without a root of its own, Android sees no gestures. */}
      <GestureHandlerRootView style={[{ flex: 1, justifyContent: floats ? "center" : "flex-end" }, vars]}>
        <Animated.View
          className="absolute inset-0"
          style={[{ backgroundColor: palette.scrim }, backdropStyle]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.sheet.close}
            className="flex-1"
            onPress={locked ? undefined : onClose}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel={label}
          className={cn(
            floats ? "w-full max-w-[520px] self-center rounded-2xl bg-elevated px-6 pt-6" : "rounded-t-2xl bg-elevated px-5",
            className,
          )}
          // The extra floor shows when a flick makes it bounce.
          style={[
            {
              // What is above it stays in sight, and long content scrolls inside.
              maxHeight: screenH - insets.top - 24,
              // A keyboard lies over a modal, so the content makes room for it.
              paddingBottom: floats ? 24 : (keyboard || Math.max(insets.bottom, 16)) + 24 + (keyboard ? 12 : 0),
              marginBottom: floats ? 0 : -24,
            },
            sheetStyle,
          ]}
        >
          {/* Only the handle drags, so lists inside still scroll. */}
          {floats ? null : (
            <GestureDetector gesture={pan}>
              <View className="-mx-5 items-center pb-4 pt-3">
                <View className="h-1 w-9 rounded-full bg-line-strong" />
              </View>
            </GestureDetector>
          )}
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
