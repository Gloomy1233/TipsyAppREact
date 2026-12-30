/** Width by height of photos seen so far, so a page knows its shape before the photo is there. */
const seen = new Map<string, number>();
const MOST = 300;

export const ratioOf = (url: string | null | undefined): number | undefined =>
  url ? seen.get(url) : undefined;

export function rememberRatio(url: string, width: number, height: number): number | undefined {
  if (!(width > 0 && height > 0)) return undefined;
  if (seen.size >= MOST) seen.delete(seen.keys().next().value!);
  seen.set(url, width / height);
  return width / height;
}
