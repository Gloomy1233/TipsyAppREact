import React from "react";
import { copy } from "@/copy";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";

export type Need = "needed" | "optional";

/** Beside the name of a field: whether you can leave it empty. Says it in words, not with a star. */
export function NeedTag({ need, className }: { need: Need; className?: string }) {
  return (
    <AppText variant="micro" maxFontSizeMultiplier={1.3} className={cn(need === "needed" ? "font-sans-semibold text-brand" : "text-ink-dim", className)}>
      {need === "needed" ? copy.common.needed : copy.common.optional}
    </AppText>
  );
}
