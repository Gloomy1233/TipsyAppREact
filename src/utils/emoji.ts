/** Joins several emoji into one, as in a family. */
const JOINER = 0x200d;

/** Changes the emoji before it: its color, its skin, a flag's region. */
const isTail = (p: number) =>
  p === 0xfe0f || (p >= 0x1f3fb && p <= 0x1f3ff) || (p >= 0xe0020 && p <= 0xe007f);

/** Half of a flag. */
const isFlagHalf = (p: number) => p >= 0x1f1e6 && p <= 0x1f1ff;

const isPicture = (p: number) =>
  (p >= 0x1f000 && p <= 0x1faff) || (p >= 0x2600 && p <= 0x27bf) || (p >= 0x2300 && p <= 0x23ff) || (p >= 0x2b00 && p <= 0x2bff);

/** A few emoji and nothing else. By number: not every engine knows `\p{Emoji}`. */
export function isOnlyEmoji(text: string, most = 3): boolean {
  let halves = 0;
  let whole = 0;
  let joined = false;
  for (const ch of text.replace(/\s/g, "")) {
    const p = ch.codePointAt(0) ?? 0;
    if (p === JOINER) {
      joined = true;
      continue;
    }
    if (isTail(p)) continue;
    if (isFlagHalf(p)) halves++;
    else if (!isPicture(p)) return false;
    else if (!joined) whole++;
    joined = false;
    if (whole + halves / 2 > most) return false;
  }
  return whole + halves / 2 > 0;
}
