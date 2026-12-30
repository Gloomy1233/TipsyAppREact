import React, { useCallback, useEffect, useState } from "react";
import {
  BackHandler,
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";

const SPRING = { damping: 26, stiffness: 300, mass: 0.9 };

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Extra classes for the sheet body. */
  className?: string;
  /** Disable drag-to-close (e.g. while submitting). */
  locked?: boolean;
}

/**
 * Bottom sheet: backdrop fade, spring slide-up, drag handle with
 * gesture-driven dismissal. Content sizes itself (wrap in a max-height
 * scroll view for long content).
 */
export function Sheet({
  visible,
  onClose,
  children,
  className,
  locked = false,
}: SheetProps) {
  const { height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const [mounted, setMounted] = useState(visible);
  const translateY = useSharedValue(screenH);
  const backdrop = useSharedValue(0);

  const finishClose = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      // next frame so the modal is mounted before animating
      requestAnimationFrame(() => {
        translateY.value = withSpring(0, SPRING);
        backdrop.value = withTiming(1, { duration: 220 });
      });
    } else if (mounted) {
      backdrop.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(screenH, { duration: 240 }, (done) => {
        if (done) runOnJS(finishClose)();
      });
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
      translateY.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        runOnJS(onClose)();
      } else {
        translateY.value = withSpring(0, SPRING);
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.value,
  }));

  if (!mounted) return null;

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* A Modal is its own window: without a root of its own, Android sees no gestures. */}
      <GestureHandlerRootView style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View
          className="absolute inset-0"
          style={[{ backgroundColor: palette.scrim }, backdropStyle]}
        >
          <Pressable className="flex-1" onPress={locked ? undefined : onClose} />
        </Animated.View>
        <Animated.View
          className={cn(
            "rounded-t-2xl border-t border-x border-line bg-elevated px-5",
            className,
          )}
          style={[{ paddingBottom: Math.max(insets.bottom, 16) }, sheetStyle]}
        >
          {/* Only the handle drags, so lists inside still scroll. */}
          <GestureDetector gesture={pan}>
            <View className="items-center pb-3 pt-2">
              <View className="h-1.5 w-12 rounded-full bg-line-strong" />
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
