import React, { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui";
import { copy } from "@/copy";

/** A row of a list that opens the rest of its part. */
export interface MoreRow {
  type: "more";
  key: string;
  part: string;
  count: number;
}

/**
 * Long parts of a list show their first few, and a button for the rest, so the
 * parts below are never a minute of scrolling away. One more than that isn't
 * worth a button.
 */
export function useFolds(first: number) {
  const [open, setOpen] = useState<readonly string[]>([]);
  const fold = <T,>(part: string, list: T[]): { shown: T[]; more: MoreRow[] } =>
    open.includes(part) || list.length <= first + 1
      ? { shown: list, more: [] }
      : { shown: list.slice(0, first), more: [{ type: "more", key: `more ${part}`, part, count: list.length }] };
  const draw = ({ part, count }: MoreRow, className = "px-5 pb-3 pt-1") => (
    <View className={className}>
      <Button title={copy.showMore.showAll(count)} variant="secondary" size="sm" icon="forward" className="self-start" onPress={() => setOpen((parts) => [...parts, part])} />
    </View>
  );
  return { open, fold, draw };
}
