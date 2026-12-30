import { useEffect, useState } from "react";
import { countdownParts } from "@/utils/datetime";

/** Counts down to a moment: by the minute, and by the second in the last hour. */
export function useCountdown(targetMs: number) {
  const [now, setNow] = useState(Date.now);
  const left = targetMs - now;

  useEffect(() => {
    if (left <= 0) return;
    const step = left > 3_600_000 ? 60_000 : 1000;
    // To the next whole step, so the numbers change when they should.
    const timer = setTimeout(() => setNow(Date.now()), left % step || step);
    return () => clearTimeout(timer);
  }, [left, now]);

  return countdownParts(targetMs, now);
}
