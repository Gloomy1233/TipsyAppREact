import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";

export interface BottomBarProps {
  /** One line over the button: what is missing, or what happens next. Words, or a line of its own. */
  note?: React.ReactNode;
  /** Lies over a page that scrolls under it. Otherwise it is the end of the page. */
  floating?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** The main action, always within reach of a thumb and above the keyboard. */
export function BottomBar({ note, floating = false, className, children }: BottomBarProps) {
  const insets = useSafeAreaInsets();
  const typing = useKeyboardHeight() > 0;
  return (
    <View
      className={cn(
        "border-t border-line px-5 pt-3",
        floating ? "absolute inset-x-0 bottom-0 bg-elevated" : "bg-app",
      )}
      style={{ paddingBottom: typing && !floating ? 10 : Math.max(insets.bottom, 14) }}
    >
      {note && typeof note !== "string" ? <View className="mb-2 items-center">{note}</View> : null}
      {note && typeof note === "string" ? (
        <AppText variant="caption" className="mb-2 text-center" accessibilityLiveRegion="polite">
          {note}
        </AppText>
      ) : null}
      <View className={cn("flex-row items-center gap-2.5", className)}>{children}</View>
    </View>
  );
}
