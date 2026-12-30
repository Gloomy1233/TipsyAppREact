import React, { forwardRef, useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { FieldNote } from "./FieldNote";
import { IconButton } from "./IconButton";
import { Loader } from "./Loader";
import { copy } from "@/copy";

export interface InputProps extends TextInputProps {
  /** Above the field, always in sight. A search field may name itself with an icon instead. */
  label?: string;
  error?: string;
  hint?: string;
  /** Only where it says something the label doesn't, such as search. */
  icon?: IconName;
  rightSlot?: React.ReactNode;
  containerClassName?: string;
  /** Renders a show/hide toggle. */
  password?: boolean;
  /** Something is being looked up for this field. */
  busy?: boolean;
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
    busy = false,
    multiline,
    multilineHeight = 110,
    editable = true,
    ...rest
  },
  ref,
) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!password);

  return (
    <View className={cn("gap-1.5", !editable && "opacity-50", containerClassName)}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View
        className={cn(
          "flex-row items-center gap-2.5 rounded-md border-[1.5px] bg-surface px-4",
          multiline ? "items-start py-3" : "min-h-[52px]",
          error ? "border-danger" : focused ? "border-brand" : "border-line-strong",
        )}
      >
        {icon ? <Icon name={icon} size={20} active={focused} /> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={error ?? hint}
          editable={editable}
          {...rest}
          // Full height: Android opens the keyboard only for a tap on the text itself.
          className={cn("flex-1 p-0 font-sans text-[16px] text-ink", !multiline && "min-h-[49px]")}
          placeholderTextColor={palette.inkFaint}
          cursorColor={palette.brand}
          selectionColor={palette.paint.lilac}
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
            multiline && { minHeight: multilineHeight, textAlignVertical: "top" },
            rest.style,
          ]}
        />
        {busy ? (
          <Loader size={16} />
        ) : password ? (
          <IconButton
            icon={hidden ? "show" : "hide"}
            label={hidden ? copy.input.showPassword : copy.input.hidePassword}
            look="plain"
            size={36}
            iconSize={20}
            className="-mr-2"
            onPress={() => setHidden((v) => !v)}
          />
        ) : (
          rightSlot
        )}
      </View>
      <FieldNote error={error} hint={hint} />
    </View>
  );
});
