import React from "react";
import { View } from "react-native";
import type { TipsyEvent } from "@/types/models";
import { AppText } from "@/components/ui/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { compactNumber } from "@/utils/format";
import { placesLeft } from "@/utils/eventState";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

type Seats = Pick<TipsyEvent, "capacity" | "counts">;

/** How full it is, as a bar. The last places go in another color. */
export function Windows({ event, width = 84, size = 6 }: { event: Seats; width?: number | `${number}%`; size?: number }) {
  const { palette } = useTheme();
  const full = Math.min(1, event.counts.approved / Math.max(1, event.capacity));
  const paint = placesLeft(event) / event.capacity <= 0.15 ? "coral" : "honey";
  return (
    <View
      className="overflow-hidden rounded-full"
      style={{ width, height: size, backgroundColor: palette.sunken }}
      importantForAccessibility="no-hide-descendants"
    >
      <View
        className="h-full rounded-full"
        // One guest is a dot, not nothing.
        style={{ width: `${Math.round(full * 100)}%`, minWidth: full > 0 ? size : 0, backgroundColor: palette.isDark ? palette.mark[paint] : paint === "honey" ? palette.mark.lilac : palette.mark[paint] }}
      />
    </View>
  );
}

/** "41 of 60 in", for a card or a row. Also when nobody is: then it is an invitation. */
export function GuestMeter({
  event,
  over = false,
  cancelled = false,
  className,
}: {
  event: Seats;
  over?: boolean;
  /** Called off: nobody was there. */
  cancelled?: boolean;
  className?: string;
}) {
  const { approved } = event.counts;
  const left = placesLeft(event);
  const words = over
    ? copy.guestMeter.were(compactNumber(approved), cancelled)
    : approved <= 1
      ? copy.guestMeter.beTheFirst
      : copy.guestMeter.countOfCapacity(compactNumber(approved), compactNumber(event.capacity));
  return (
    <View
      accessible
      accessibilityLabel={
        over
          ? words
          : approved <= 1
            ? copy.guestMeter.nobodyIsOnThe(left)
            : copy.guestMeter.goingAndLeft(approved, event.capacity, left)
      }
      className={cn("items-end gap-1", className)}
    >
      <AppText variant="captionMedium" className="text-ink">
        {words}
      </AppText>
      {over ? null : <Windows event={event} />}
    </View>
  );
}
