const SHORTEST = 60;
const LONGEST = 2000;
const GAPS = 7;
const IN_ALL = 4000;

/**
 * A knock is played on somebody else's phone, so whatever was stored becomes a
 * short rhythm: at most eight knocks in four seconds. Null when it isn't one.
 */
export function cleanKnock(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const gaps: number[] = [];
  let length = 0;
  for (const raw of value) {
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const gap = Math.round(Math.min(LONGEST, Math.max(SHORTEST, raw)));
    length += gap;
    if (gaps.length === GAPS || length > IN_ALL) break;
    gaps.push(gap);
  }
  return gaps;
}
