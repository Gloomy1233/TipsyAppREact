import React from "react";
import { View } from "react-native";
import type { TipsyEvent } from "@/types/models";
import { arch } from "@/components/door/Door";
import { AppText } from "@/components/ui/AppText";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { compactNumber } from "@/utils/format";
import { litWindows, placesLeft } from "@/utils/eventState";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

type Seats = Pick<TipsyEvent, "capacity" | "counts">;

/** The house from the street: a window lights up as people say they're coming. */
export function Windows({ event, count = 8, size = 8 }: { event: Seats; count?: number; size?: number }) {
  const { palette } = useTheme();
  const glow = useGlow();
  const lit = litWindows(event, count);
  // The last places go in another color.
  const paint = placesLeft(event) / event.capacity <= 0.15 ? "coral" : "honey";
  return (
    <View className="flex-row" style={{ gap: Math.max(2, size * 0.3) }} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            arch(size, 1.5),
            {
              width: size,
              height: size * 1.4,
              backgroundColor: i < lit ? palette.paint[paint] : palette.sunken,
              borderWidth: 1,
              borderColor: i < lit ? palette.mark[paint] : palette.lineStrong,
            },
            i < lit && glow(paint, size * 0.5),
          ]}
        />
      ))}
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
