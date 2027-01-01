import React from "react";
import { View } from "react-native";
import { FrameWidth, TWO_COLUMNS, useFrame } from "@/hooks/useFrame";

const LIST = 360;

/** The list and a chat next to each other where both fit. Elsewhere only one of them. */
export function ChatsBeside({
  list,
  alone,
  children,
}: {
  list: React.ReactElement;
  /** Which one a phone shows. */
  alone: "list" | "chat";
  /** The chat. */
  children: React.ReactNode;
}) {
  const { width } = useFrame();
  if (width < TWO_COLUMNS) return alone === "list" ? list : <>{children}</>;
  return (
    <View className="flex-1 flex-row bg-app">
      <View className="border-r border-line" style={{ width: LIST }}>
        <FrameWidth width={LIST}>{list}</FrameWidth>
      </View>
      <View className={alone === "list" ? "min-w-0 flex-1 justify-center" : "min-w-0 flex-1"}>
        <FrameWidth width={width - LIST}>{children}</FrameWidth>
      </View>
    </View>
  );
}
