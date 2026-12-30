import React, { useState } from "react";
import { Platform, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Cake } from "lucide-react-native";
import dayjs from "dayjs";
import { useTheme } from "@/theme/ThemeProvider";
import { ageOn, birthDateOf, MIN_AGE } from "@/utils/age";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";

export interface BirthDateFieldProps {
  /** Noon UTC on the day, or null. */
  value: number | null;
  onChange: (birthDate: number) => void;
  error?: string;
  hint?: string;
}

/** Picks a birthday. It can be set once, so say that in the hint. */
export function BirthDateField({ value, onChange, error, hint }: BirthDateFieldProps) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);
  // The day in UTC, shown as that same day wherever the phone is.
  const day = value === null ? null : dayjs(new Date(value).toISOString().slice(0, 10));

  return (
    <View className="gap-1.5">
      <AppText variant="label">Birthday</AppText>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Birthday"
        onPress={() => setOpen(true)}
        className={cn(
          "h-[52px] flex-row items-center gap-2.5 rounded-md border bg-sunken px-4",
          error ? "border-danger" : "border-line",
        )}
      >
        <Cake size={17} color={palette.inkFaint} />
        <AppText variant="body" className={day ? "text-ink" : "text-ink-faint"}>
          {day ? `${day.format("D MMMM YYYY")} · ${ageOn(value!)} years old` : "Pick the day"}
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
      {error ? (
        <AppText variant="micro" className="text-danger">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="micro">{hint}</AppText>
      ) : null}
    </View>
  );
}
