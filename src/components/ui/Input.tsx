import React, { forwardRef, useState } from "react";
import {
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerClassName?: string;
  /** Renders a show/hide toggle. */
  password?: boolean;
  multilineHeight?: number;
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    error,
    hint,
    icon,
    rightSlot,
    containerClassName,
    password,
    multiline,
    multilineHeight = 110,
    ...rest
  },
  ref,
) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!password);

  return (
    <View className={cn("gap-1.5", containerClassName)}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View
        className={cn(
          "flex-row items-center gap-2.5 rounded-md border bg-sunken px-4",
          multiline ? "py-3 items-start" : "h-[52px]",
          focused ? "border-brand" : "border-line",
          error && "border-danger",
        )}
      >
        {icon ? <View className={multiline ? "mt-0.5" : ""}>{icon}</View> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          {...rest}
          // Full height: Android opens the keyboard only for a tap on the text itself.
          className={cn("flex-1 font-sans text-[15px] text-ink p-0", !multiline && "h-full")}
          placeholderTextColor={palette.inkFaint}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          secureTextEntry={hidden}
          multiline={multiline}
          style={[
            multiline && { height: multilineHeight, textAlignVertical: "top" },
            rest.style,
          ]}
        />
        {password ? (
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            onPress={() => setHidden((v) => !v)}
            hitSlop={8}
          >
            {hidden ? (
              <EyeOff size={18} color={palette.inkFaint} />
            ) : (
              <Eye size={18} color={palette.inkFaint} />
            )}
          </AnimatedPressable>
        ) : (
          rightSlot
        )}
      </View>
      {error ? (
        <AppText variant="micro" className="text-danger">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="micro">{hint}</AppText>
      ) : null}
    </View>
  );
});
