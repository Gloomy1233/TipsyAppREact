import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { goBack } from "@/utils/goBack";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  /** Slot rendered on the right side. */
  right?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  transparent?: boolean;
  className?: string;
}

export function IconButton({
  children,
  onPress,
  className,
  glass = false,
  disabled,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  className?: string;
  glass?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      pressScale={0.9}
      haptic="light"
      hitSlop={6}
      className={cn(
        "h-10 w-10 items-center justify-center rounded-full",
        glass
          ? "bg-black/30 border border-white/20"
          : "bg-surface border border-line",
        className,
      )}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Header({
  title,
  subtitle,
  right,
  showBack = true,
  onBack,
  transparent = false,
  className,
}: HeaderProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

  return (
    <View
      className={cn(
        "flex-row items-center gap-3 px-5 pb-3",
        !transparent && "bg-app",
        className,
      )}
      style={{ paddingTop: insets.top + 6 }}
    >
      {showBack && (
        <IconButton
          glass={transparent}
          onPress={onBack ?? goBack}
        >
          <ChevronLeft
            size={22}
            color={transparent ? "#FFFFFF" : palette.ink}
          />
        </IconButton>
      )}
      <View className="flex-1">
        {title ? (
          <AppText
            variant="heading"
            numberOfLines={1}
            className={transparent ? "text-white" : undefined}
          >
            {title}
          </AppText>
        ) : null}
        {subtitle ? (
          <AppText
            variant="micro"
            numberOfLines={1}
            className={transparent ? "text-white/70" : undefined}
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
    </View>
  );
}
