import { useEffect, useState } from "react";
import { countdownParts } from "@/utils/datetime";

/** Counts down to a moment, by the second. */
export function useCountdown(targetMs: number) {
  const [now, setNow] = useState(Date.now);
  const left = targetMs - now;

  useEffect(() => {
    if (left <= 0) return;
    // To the next whole second, so the numbers change when they should.
    const timer = setTimeout(() => setNow(Date.now()), left % 1000 || 1000);
    return () => clearTimeout(timer);
  }, [left, now]);

  return countdownParts(targetMs, now);
}
