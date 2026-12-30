import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { View } from "react-native";
import Animated, {
  FadeInUp,
  FadeOutUp,
  LinearTransition,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Icon, type IconName } from "@/components/icons/Icon";
import { duration, ease } from "@/theme/motion";
import { useShadow } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

interface ToastContextValue {
  show: (kind: ToastKind, title: string, message?: string) => void;
}

const LOOK: Record<ToastKind, { icon: IconName; box: string; rest: number }> = {
  success: { icon: "check", box: "bg-success", rest: 3200 },
  // What went wrong takes longer to read.
  error: { icon: "alert", box: "bg-accent", rest: 5200 },
  info: { icon: "info", box: "bg-info", rest: 3200 },
};

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const insets = useSafeAreaInsets();
  const shadow = useShadow();

  const show = useCallback(
    (kind: ToastKind, title: string, message?: string) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, kind, title, message }]);
      Haptics.notificationAsync(
        kind === "success"
          ? Haptics.NotificationFeedbackType.Success
          : kind === "error"
            ? Haptics.NotificationFeedbackType.Error
            : Haptics.NotificationFeedbackType.Warning,
      );
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, LOOK[kind].rest);
    },
    [],
  );

  // The same object every time: a toast mustn't redraw every screen that can show one.
  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View
        pointerEvents="none"
        className="absolute left-4 right-4"
        style={{ top: insets.top + 8 }}
      >
        {toasts.map((t) => (
          <Animated.View
            key={t.id}
            accessible
            accessibilityRole="alert"
            accessibilityLiveRegion={t.kind === "error" ? "assertive" : "polite"}
            entering={FadeInUp.duration(duration.room).easing(ease.out)}
            exiting={FadeOutUp.duration(duration.quick)}
            layout={LinearTransition.duration(duration.quick)}
            className="mb-2 flex-row items-center gap-3 rounded-lg bg-elevated p-2.5 pr-4"
            style={shadow}
          >
            <View className={cn("h-11 w-11 items-center justify-center rounded-sm", LOOK[t.kind].box)}>
              <Icon name={LOOK[t.kind].icon} size={24} onPaint playOnMount />
            </View>
            <View className="flex-1">
              <AppText variant="bodySemibold" numberOfLines={2}>
                {t.title}
              </AppText>
              {t.message ? (
                <AppText variant="caption" numberOfLines={4}>
                  {t.message}
                </AppText>
              ) : null}
            </View>
          </Animated.View>
        ))}
      </View>
    </ToastContext.Provider>
  );
}
