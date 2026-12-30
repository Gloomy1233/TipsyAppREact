import React, { useState } from "react";
import { View } from "react-native";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { copy } from "@/copy";

const LINES = 6;

/** Someone's own words. A long story starts folded, so what comes after it isn't lost. */
export function LongText({ children }: { children: string }) {
  const [open, setOpen] = useState(false);
  const long = children.length > 320 || children.split("\n").length > LINES;
  return (
    <View className="gap-2">
      <AppText numberOfLines={long && !open ? LINES : undefined}>{children}</AppText>
      {long ? (
        <Button
          title={open ? copy.longText.showLess : copy.longText.readMore}
          size="sm"
          variant="ghost"
          className="self-start"
          onPress={() => setOpen(!open)}
        />
      ) : null}
    </View>
  );
}
