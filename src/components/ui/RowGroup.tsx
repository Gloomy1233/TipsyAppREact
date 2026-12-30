import React from "react";
import { View } from "react-native";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { Card } from "./Card";

/** Rows that belong together, with a line between them. */
export function RowGroup({
  title,
  note,
  children,
  className,
}: {
  title?: string;
  /** What to know about all of them. */
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const rows = React.Children.toArray(children);
  return (
    <View className={cn("gap-3", className)}>
      {title ? (
        <View className="gap-1">
          <AppText variant="heading">{title}</AppText>
          {note ? <AppText variant="caption">{note}</AppText> : null}
        </View>
      ) : null}
      <Card className="overflow-hidden">
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 ? <View className="mx-4 h-px bg-line" /> : null}
            {row}
          </View>
        ))}
      </Card>
    </View>
  );
}
