/** Accents and capitals don't matter, and a final sigma is a sigma. Same as in firebase/functions/src/search.ts. */
export const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .trim();

export const wordsOf = (text: string): string[] =>
  plain(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** The handle as it is, or every word typed at the start of a word in the name. */
export function matchesPerson(
  person: { displayName: string; handle: string },
  typed: string,
): boolean {
  const handle = plain(typed).replace(/^@/, "");
  if (!handle) return false;
  if (plain(person.handle).startsWith(handle)) return true;
  const typedWords = wordsOf(typed);
  const names = [...wordsOf(person.displayName), plain(person.handle)];
  return typedWords.length > 0 && typedWords.every((word) => names.some((n) => n.startsWith(word)));
}
