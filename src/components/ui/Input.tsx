import React, { forwardRef, useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { FieldNote } from "./FieldNote";
import { IconButton } from "./IconButton";
import { Loader } from "./Loader";
import { NeedTag, type Need } from "./NeedTag";
import { copy } from "@/copy";

export interface InputProps extends TextInputProps {
  /** Above the field, always in sight. A search field may name itself with an icon instead. */
  label?: string;
  /** Whether it can be left empty, next to the label. */
  need?: Need;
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
    need,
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
  const material = useMaterial();
  /** Material: the label is in the field, and a search field is a pill. */
  const inside = material && !!label;
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!password);

  return (
    <View className={cn("gap-1.5", !editable && "opacity-50", containerClassName)}>
      {label && !inside ? (
        <View className="flex-row items-baseline justify-between gap-3">
          <AppText variant="label" className="shrink">
            {label}
          </AppText>
          {need ? <NeedTag need={need} /> : null}
        </View>
      ) : null}
      <View
        className={cn(
          "flex-row items-center gap-2.5 px-4",
          material
            ? cn("bg-sunken", inside ? "rounded-t-field border-b-2" : multiline ? "rounded-field" : "rounded-pill", inside && "min-h-[56px] pb-1 pt-6")
            : cn("rounded-field border-[1.5px] bg-surface", multiline ? "py-3" : "min-h-[52px]"),
          multiline && "items-start",
          error ? "border-danger" : focused ? "border-brand" : material ? "border-line-strong" : "border-line",
          !material && !error && !focused && "border-line-strong",
        )}
      >
        {inside ? (
          <AppText
            variant="micro"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            className={cn("absolute left-4 right-4 top-2", error ? "text-danger" : focused ? "text-brand" : "text-ink-dim")}
          >
            {label}
          </AppText>
        ) : null}
        {inside && need ? <NeedTag need={need} className="absolute right-4 top-2" /> : null}
        {icon ? <Icon name={icon} size={20} active={focused} /> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={[need && (need === "needed" ? copy.common.needed : copy.common.optional), error ?? hint].filter(Boolean).join(". ") || undefined}
          editable={editable}
          {...rest}
          // Full height: Android opens the keyboard only for a tap on the text itself.
          className={cn("flex-1 p-0 font-sans text-[16px] text-ink", !multiline && (inside ? "min-h-[28px]" : "min-h-[49px]"))}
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
