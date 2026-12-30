/** Accents and capitals don't matter, and a final sigma is a sigma. Same as in src/utils/search.ts. */
export const plain = (text: unknown): string =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .trim();

const LONGEST = 15;
const MOST = 80;

/** Every beginning, from two letters on, of every word in the name and of the handle. */
export function searchKeys(displayName: unknown, handle: unknown): string[] {
  const words = [plain(handle), ...plain(displayName).split(/[^\p{L}\p{N}]+/u)].filter((w) => w.length > 0);
  const keys = new Set<string>();
  for (const word of words) {
    const letters = [...word].slice(0, LONGEST);
    if (letters.length === 1) keys.add(letters[0]);
    for (let n = 2; n <= letters.length; n++) keys.add(letters.slice(0, n).join(""));
  }
  return [...keys].slice(0, MOST);
}
