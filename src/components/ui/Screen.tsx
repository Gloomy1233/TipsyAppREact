import React from "react";
import {
  ScrollView,
  View,
  type RefreshControlProps,
  type ViewProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/utils/cn";

export interface ScreenProps extends ViewProps {
  /** Wrap children in a ScrollView. */
  scroll?: boolean;
  /** Apply top safe-area padding (off for screens with custom headers). */
  safeTop?: boolean;
  safeBottom?: boolean;
  padded?: boolean;
  className?: string;
  contentClassName?: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

export function Screen({
  scroll = false,
  safeTop = true,
  safeBottom = false,
  padded = true,
  className,
  contentClassName,
  children,
  refreshControl,
  ...rest
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const padTop = safeTop ? insets.top : 0;
  const padBottom = safeBottom ? Math.max(insets.bottom, 16) : 0;

  if (scroll) {
    return (
      <View className={cn("flex-1 bg-app", className)} {...rest}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: padTop,
            paddingBottom: padBottom + 32,
          }}
          contentContainerClassName={cn(padded && "px-5", contentClassName)}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      className={cn("flex-1 bg-app", padded && "px-5", className)}
      style={{ paddingTop: padTop, paddingBottom: padBottom }}
      {...rest}
    >
      {children}
    </View>
  );
}
