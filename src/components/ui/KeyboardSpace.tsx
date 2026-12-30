import React, { useState } from "react";
import { View, type ViewProps } from "react-native";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { cn } from "@/utils/cn";

/**
 * Frame for any screen with a text field: keeps its content above the keyboard.
 *
 * Android sometimes makes the app smaller for the keyboard, and sometimes lays
 * the keyboard over it. So only what the app didn't already give up is added.
 */
export function KeyboardSpace({ className, style, ...rest }: ViewProps) {
  const keyboard = useKeyboardHeight();
  const [size, setSize] = useState({ now: 0, full: 0 });
  const givenUp = size.full - size.now;
  return (
    <View
      onLayout={({ nativeEvent }) => {
        const now = nativeEvent.layout.height;
        setSize((s) => ({ now, full: Math.max(s.full, now) }));
      }}
      className={cn("flex-1 bg-app", className)}
      style={[{ paddingBottom: keyboard && Math.max(0, keyboard - givenUp) }, style]}
      {...rest}
    />
  );
}
