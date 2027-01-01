import React from "react";
import { Modal, Platform, Pressable, ScrollView, View } from "react-native";
import Animated, { FadeIn, ZoomIn, useReducedMotion } from "react-native-reanimated";
import type { PaintName } from "@/theme/palette";
import { Icon, type IconName } from "@/components/icons/Icon";
import { duration, ease } from "@/theme/motion";
import { useMaterial, useModalVars, useShadow, useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";
import { Button } from "./Button";

export interface DialogProps {
  visible: boolean;
  /** Going back, tapping beside it and the quiet button all do this. */
  onClose: () => void;
  icon?: IconName;
  paint?: PaintName;
  /** The question, with the thing it is about in it. */
  title: string;
  message?: string;
  /** Says what happens: "Cancel the party", never "OK" or "Yes". */
  confirmTitle: string;
  onConfirm: () => void;
  /** Can't be undone. */
  danger?: boolean;
  loading?: boolean;
  /** What went wrong the last time it was tried. */
  error?: string | null;
  closeTitle: string;
}

/** Asks before something that is hard to take back. Everything else just happens, or opens a sheet. */
export function Dialog({
  visible,
  onClose,
  icon,
  paint,
  title,
  message,
  confirmTitle,
  onConfirm,
  danger = false,
  loading = false,
  error,
  closeTitle,
}: DialogProps) {
  const { palette } = useTheme();
  const shadow = useShadow();
  const material = useMaterial();
  const reduced = useReducedMotion();
  const close = loading ? undefined : onClose;
  const vars = useModalVars();
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <View className="flex-1 justify-center px-6" style={[{ backgroundColor: palette.scrim }, vars]}>
        <Pressable
          // The quiet button says the same to a screen reader.
          accessible={false}
          importantForAccessibility="no"
          className="absolute inset-0"
          onPress={close}
        />
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          // In a browser `dialog-in` in web.css does this: Reanimated 4.1.7 throws after an
          // entrance with its own starting values, when it puts the element "back in place".
          entering={
            Platform.OS === "web"
              ? undefined
              : reduced
                ? FadeIn.duration(duration.quick)
                : ZoomIn.duration(duration.quick).easing(ease.out).withInitialValues({ transform: [{ scale: 0.95 }] })
          }
          className="dialog-in max-h-[85%] w-full max-w-[400px] self-center rounded-xl bg-elevated p-6"
          style={shadow}
        >
          <ScrollView bounces={false} contentContainerClassName="gap-2">
            {icon ? <Icon name={icon} paint={paint} size={material ? 24 : 36} playOnMount style={{ marginBottom: 4, alignSelf: material ? "center" : undefined }} /> : null}
            <AppText variant="heading" className={material && icon ? "text-center" : undefined}>{title}</AppText>
            {message ? <AppText className="text-ink-dim">{message}</AppText> : null}
            {error ? (
              <AppText variant="caption" accessibilityLiveRegion="polite" className="text-danger">
                {error}
              </AppText>
            ) : null}
            <View className={material ? "mt-4 flex-row-reverse flex-wrap gap-2" : "mt-4 gap-2.5"}>
              <Button
                title={confirmTitle}
                variant={danger ? "danger" : "primary"}
                size={material ? "sm" : "md"}
                loading={loading}
                onPress={onConfirm}
              />
              <Button title={closeTitle} size={material ? "sm" : "md"} variant={material ? "text" : "secondary"} disabled={loading} onPress={onClose} />
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
