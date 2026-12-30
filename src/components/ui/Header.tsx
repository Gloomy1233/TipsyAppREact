import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { goBack } from "@/utils/goBack";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";

export interface HeaderProps {
  title?: string;
  subtitle?: string;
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
  right,
  showBack = true,
  onBack,
  transparent = false,
  className,
}: HeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={cn("flex-row items-center gap-3 px-4 pb-3", !transparent && "bg-app", className)}
      style={{ paddingTop: insets.top + 6 }}
    >
      {showBack && (
        <IconButton
          icon="back"
          label="Back"
          look={transparent ? "glass" : "plain"}
          onPress={onBack ?? goBack}
          className={transparent ? undefined : "-ml-2 -mr-2"}
        />
      )}
      <View className="flex-1">
        {title ? (
          <AppText variant="heading" numberOfLines={1} className={transparent ? "text-white" : undefined}>
            {title}
          </AppText>
        ) : null}
        {subtitle ? (
          <AppText
            variant="caption"
            numberOfLines={1}
            className={transparent ? "text-white" : undefined}
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
    </View>
  );
}
