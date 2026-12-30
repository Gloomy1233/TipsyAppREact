import { useEffect, useState } from "react";

const MINUTE = 60_000;

/**
 * The time, kept current: on each minute, and exactly at the moments given,
 * so a page turns "live" when the party does.
 */
export function useNow(...moments: number[]): number {
  const [now, setNow] = useState(Date.now);
  const key = moments.join();

  useEffect(() => {
    const next = [now - (now % MINUTE) + MINUTE, ...key.split(",").map(Number)].filter(
      (t) => t > now,
    );
    const timer = setTimeout(() => setNow(Date.now()), Math.min(...next) - now + 5);
    return () => clearTimeout(timer);
  }, [now, key]);

  return now;
}
