import React, { useState } from "react";
import { Platform, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import dayjs from "dayjs";
import { Icon } from "@/components/icons/Icon";
import { ageOn, birthDateOf, MIN_AGE } from "@/utils/age";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";
import { FieldNote } from "./FieldNote";

export interface BirthDateFieldProps {
  /** Noon UTC on the day, or null. */
  value: number | null;
  onChange: (birthDate: number) => void;
  error?: string;
  hint?: string;
}

/** Picks a birthday. It can be set once, so say that in the hint. */
export function BirthDateField({ value, onChange, error, hint }: BirthDateFieldProps) {
  const [open, setOpen] = useState(false);
  // The day in UTC, shown as that same day wherever the phone is.
  const day = value === null ? null : dayjs(new Date(value).toISOString().slice(0, 10));

  return (
    <View className="gap-1.5">
      <AppText variant="label">Birthday</AppText>
      <AnimatedPressable
        accessibilityLabel="Birthday"
        accessibilityValue={day ? { text: day.format("D MMMM YYYY") } : undefined}
        onPress={() => setOpen(true)}
        className={cn(
          "min-h-[52px] flex-row items-center gap-2.5 rounded-md border-[1.5px] bg-surface px-4",
          error ? "border-danger" : "border-line-strong",
        )}
      >
        <Icon name="cake" size={20} />
        <AppText variant="body" className={day ? "text-ink" : "text-ink-faint"}>
          {day ? `${day.format("D MMMM YYYY")}, ${ageOn(value!)} years old` : "Pick the day"}
        </AppText>
      </AnimatedPressable>
      {open && (
        <DateTimePicker
          value={day?.toDate() ?? dayjs().subtract(21, "year").toDate()}
          mode="date"
          display="spinner"
          maximumDate={dayjs().subtract(MIN_AGE, "year").toDate()}
          minimumDate={dayjs().subtract(110, "year").toDate()}
          onChange={(event, date) => {
            setOpen(Platform.OS === "ios");
            if (event.type === "set" && date) onChange(birthDateOf(date));
          }}
        />
      )}
      <FieldNote error={error} hint={hint} />
    </View>
  );
}
