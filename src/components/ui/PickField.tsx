import React, { useState } from "react";
import { Platform, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import dayjs from "dayjs";
import { Icon } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";

export interface PickFieldProps {
  label: string;
  /** Epoch ms. Only the day or only the hour of it changes. */
  value: number;
  mode: "date" | "time";
  onChange: (value: number) => void;
  className?: string;
}

/** A day or an hour, picked with the phone's own picker. */
export function PickField({ label, value, mode, onChange, className }: PickFieldProps) {
  const [open, setOpen] = useState(false);
  const words = dayjs(value).format(mode === "date" ? "ddd, D MMM" : "HH:mm");
  return (
    <View className={cn("gap-1.5", className)}>
      <AppText variant="label">{label}</AppText>
      <AnimatedPressable
        accessibilityLabel={label}
        accessibilityValue={{ text: words }}
        onPress={() => setOpen(true)}
        className="min-h-[52px] flex-row items-center gap-2.5 rounded-md border-[1.5px] border-line-strong bg-surface px-4"
      >
        <Icon name={mode === "date" ? "calendar" : "clock"} size={20} />
        <AppText className="shrink" numberOfLines={1}>
          {words}
        </AppText>
      </AnimatedPressable>
      {open ? (
        <DateTimePicker
          value={new Date(value)}
          mode={mode}
          is24Hour
          minimumDate={mode === "date" ? new Date() : undefined}
          onChange={(_, picked) => {
            setOpen(Platform.OS === "ios");
            if (!picked) return;
            const [day, hour] = mode === "date" ? [dayjs(picked), dayjs(value)] : [dayjs(value), dayjs(picked)];
            onChange(day.hour(hour.hour()).minute(hour.minute()).second(0).millisecond(0).valueOf());
          }}
        />
      ) : null}
    </View>
  );
}
