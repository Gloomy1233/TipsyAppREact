import { useEffect, useState } from "react";
import { countdownParts } from "@/utils/datetime";

/** Ticking countdown to a timestamp; updates every second under 1h left. */
export function useCountdown(targetMs: number) {
  const [parts, setParts] = useState(() => countdownParts(targetMs));

  useEffect(() => {
    const tick = () => setParts(countdownParts(targetMs));
    tick();
    const remaining = targetMs - Date.now();
    const interval = remaining > 3_600_000 ? 30_000 : 1000;
    const id = setInterval(tick, interval);
    return () => clearInterval(id);
  }, [targetMs]);

  return parts;
}

/** Re-renders on an interval — for relative timestamps ("4m ago"). */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
