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

/** After this much quiet the knock is over, and plays back. */
export const QUIET_MS = 1200;

/** One more knock at this moment. The same list again when there is no room for it. */
export function addKnock(times: number[], at: number): number[] {
  return times.length > GAPS || at - (times[0] ?? at) > IN_ALL ? times : [...times, at];
}

/** What is stored of it. Null when nobody knocked. */
export const gapsOf = (times: number[]) =>
  times.length ? cleanKnock(times.slice(1).map((at, i) => at - times[i]!)) : null;

/** When each knock comes, counted from the first. */
export const beatsOf = (gaps: number[]) => gaps.reduce((beats, gap) => [...beats, beats.at(-1)! + gap], [0]);

/** The same rhythm, told faster if it takes longer than this. */
export function squeeze(gaps: number[], within: number): number[] {
  const length = beatsOf(gaps).at(-1)!;
  return length <= within ? gaps : gaps.map((gap) => Math.max(SHORTEST, Math.round((gap * within) / length)));
}

/**
 * The space before each following dot, for a row at most this wide where two
 * dots never touch. A quick knock doesn't fill it.
 */
export const spacesOf = (gaps: number[], width: number, dot: number) => {
  const least = dot * 0.4;
  const room = Math.max(0, width - (GAPS + 1) * dot - GAPS * least);
  const length = Math.max(1600, beatsOf(gaps).at(-1)!);
  return gaps.map((gap) => least + (gap / length) * room);
};

/** What is drawn when it starts must be out of the way before the first knock, or that one comes late. */
const LEAD = 80;

let stopLast: (() => void) | null = null;

/**
 * Calls `onBeat` at every knock, then `onEnd`, also when it is stopped. Only one
 * knock plays at a time: the next one stops it.
 */
export function playKnock(gaps: number[], onBeat: (i: number) => void, onEnd: () => void): () => void {
  stopLast?.();
  let timer: ReturnType<typeof setTimeout>;
  const stop = () => {
    if (stopLast !== stop) return;
    stopLast = null;
    clearTimeout(timer);
    onEnd();
  };
  // A busy phone may be late with one. The next gap makes up for it, but two never come at once.
  const beat = (i: number, due: number) => {
    const next = due + (gaps[i] ?? 300);
    const wait = Math.max(SHORTEST, next - Date.now());
    timer = setTimeout(() => (i < gaps.length ? beat(i + 1, next) : stop()), wait);
    onBeat(i);
  };
  timer = setTimeout(() => beat(0, Date.now()), LEAD);
  stopLast = stop;
  return stop;
}
