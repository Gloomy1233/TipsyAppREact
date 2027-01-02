import React from "react";
import { View } from "react-native";
import type { PaintName } from "@/theme/palette";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";

export interface FactProps {
  icon: IconName;
  title: string;
  detail?: string;
  paint?: PaintName;
  right?: React.ReactNode;
  className?: string;
}

/** Something to know: when, how many, what to wear. An icon and words, no box around it. Takes the whole line: side by side, the words have no width on Android, so use `Trait` there. */
export function Fact({ icon, title, detail, paint, right, className }: FactProps) {
  return (
    <View className={cn("flex-row items-center gap-3.5", className)}>
      <Icon name={icon} size={26} paint={paint} />
      <View className="flex-1">
        <AppText variant="bodyMedium">{title}</AppText>
        {detail ? <AppText variant="caption">{detail}</AppText> : null}
      </View>
      {right}
    </View>
  );
}

/** A short fact among others, side by side: a kind of music, a drink. Not to tap, so no box. */
export function Trait({ icon, label }: { icon: IconName | null; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      {icon ? <Icon name={icon} size={20} /> : null}
      <AppText variant="captionMedium" className="text-ink">
        {label}
      </AppText>
    </View>
  );
}
