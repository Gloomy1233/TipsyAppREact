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
import { CheckCircle2, Info, XCircle } from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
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

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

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
      }, 3200);
    },
    [],
  );

  // The same object every time: a toast mustn't redraw every screen that can show one.
  const value = useMemo(() => ({ show }), [show]);

  const iconFor = (kind: ToastKind) => {
    switch (kind) {
      case "success":
        return <CheckCircle2 size={20} color={palette.success} />;
      case "error":
        return <XCircle size={20} color={palette.danger} />;
      default:
        return <Info size={20} color={palette.info} />;
    }
  };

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
            entering={FadeInUp.springify().damping(18)}
            exiting={FadeOutUp.duration(180)}
            layout={LinearTransition.springify()}
            className="mb-2 flex-row items-center gap-3 rounded-lg border border-line bg-elevated px-4 py-3"
            style={{
              shadowColor: palette.shadow,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: palette.isDark ? 0.5 : 0.12,
              shadowRadius: 16,
              elevation: 8,
            }}
          >
            {iconFor(t.kind)}
            <View className="flex-1">
              <AppText variant="bodySemibold" numberOfLines={1}>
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
