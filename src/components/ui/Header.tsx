import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { goBack } from "@/utils/goBack";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";
import { copy } from "@/copy";

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  /** Who or what this page is about, next to the title. */
  face?: React.ReactNode;
  /** Opens what the title names. */
  onTitlePress?: () => void;
  titleHint?: string;
  /** Slot rendered on the right side. */
  right?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  /** Lies on a photo. */
  transparent?: boolean;
  className?: string;
}

export function Header({
  title,
  subtitle,
  face,
  onTitlePress,
  titleHint,
  right,
  showBack = true,
  onBack,
  transparent = false,
  className,
}: HeaderProps) {
  const insets = useSafeAreaInsets();
  const words = (
    <View className="flex-1">
      {title ? (
        <AppText variant="heading" numberOfLines={1} className={transparent ? "text-white" : undefined}>
          {title}
        </AppText>
      ) : null}
      {subtitle ? (
        <AppText variant="caption" numberOfLines={1} className={transparent ? "text-white" : undefined}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
  return (
    <View
      className={cn("flex-row items-center gap-3 px-4 pb-3", !transparent && "bg-app", className)}
      style={{ paddingTop: insets.top + 6 }}
    >
      {showBack && (
        <IconButton
          icon="back"
          label={copy.common.back}
          look={transparent ? "glass" : "plain"}
          onPress={onBack ?? goBack}
          className={transparent ? undefined : "-ml-2 -mr-2"}
        />
      )}
      {onTitlePress ? (
        <AnimatedPressable
          accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
          accessibilityHint={titleHint}
          pressScale={1}
          pressOpacity={0.6}
          onPress={onTitlePress}
          className="min-h-[48px] flex-1 flex-row items-center gap-3"
        >
          {face}
          {words}
        </AnimatedPressable>
      ) : (
        <>
          {face}
          {words}
        </>
      )}
      {right}
    </View>
  );
}
