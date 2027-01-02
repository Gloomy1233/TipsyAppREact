import { useState } from "react";

/**
 * How often a number went up while I was looking. 0 until then, so what was
 * there already isn't celebrated. Undefined while it isn't known yet.
 */
export function useGrew(n: number | undefined): number {
  const [seen, setSeen] = useState({ n, times: 0 });
  if (n === undefined || n === seen.n) return seen.times;
  const times = seen.times + Number(seen.n !== undefined && n > seen.n);
  setSeen({ n, times });
  return times;
}
