/**
 * Where a video was filmed, taken out before anybody else gets the file.
 *
 * Phones write the exact place into MP4 and MOV files. A party's address is
 * hidden until the host lets you in, so its video must not give it away. Only
 * bytes are overwritten and none are added or removed: every other address
 * inside the file stays right, and the video itself isn't touched.
 */

/** Bytes to write over what is there. */
export interface Patch {
  offset: number;
  bytes: Uint8Array;
}
export type ReadBytes = (offset: number, length: number) => Uint8Array;

/** Boxes at the top of a file that can hold words about the video. The rest is picture and sound. */
const WORDY = ["moov", "meta", "udta", "uuid"];
/** The index of an hour of video is a few MB. */
const MOST = 48 * 1024 * 1024;

const ascii = (bytes: Uint8Array) => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return out;
};
const uint32 = (b: Uint8Array, at: number) =>
  b[at] * 0x1000000 + (b[at + 1] << 16) + (b[at + 2] << 8) + b[at + 3];

/** "+37.9715+023.7267/", as in Android's `©xyz` and Apple's `location.ISO6709`. */
const ISO6709 = /[+-]\d{2}(?:\.\d+)?[+-]\d{3}(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)?(?:CRS[\w-]*)?\//g;
/** GPS values in XMP, as attributes or as elements. */
const XMP = /(GPS(?:Latitude|Longitude|Altitude|DestLatitude|DestLongitude)\s*(?:=\s*["']|>))([^"'<]*)/g;

function cleaned(bytes: Uint8Array): Uint8Array | null {
  const words = ascii(bytes);
  const out = bytes.slice();
  let changed = false;
  const blank = (from: number, to: number, how: (code: number) => number) => {
    for (let i = from; i < to; i++) out[i] = how(out[i]);
    changed = true;
  };
  const zeroDigits = (code: number) => (code >= 48 && code <= 57 ? 48 : code);

  for (const m of words.matchAll(ISO6709)) blank(m.index, m.index + m[0].length, zeroDigits);
  for (const m of words.matchAll(XMP)) {
    const from = m.index + m[1].length;
    blank(from, from + m[2].length, zeroDigits);
  }
  // 3GPP keeps it as numbers, in a box of its own: [size][loci][version, name, role, place].
  for (let at = words.indexOf("loci"); at >= 4; at = words.indexOf("loci", at + 4)) {
    const size = uint32(bytes, at - 4);
    if (size < 16 || at - 4 + size > bytes.length) continue;
    out.set([0x66, 0x72, 0x65, 0x65], at); // "free": room nobody reads
    blank(at + 4, at - 4 + size, () => 0);
  }
  return changed ? out : null;
}

/** What to overwrite, which may be nothing. Null when this isn't a video we can check. */
export function hidePlace(read: ReadBytes, fileSize: number): Patch[] | null {
  const patches: Patch[] = [];
  let isVideo = false;
  let at = 0;
  while (at + 8 <= fileSize) {
    const head = read(at, Math.min(16, fileSize - at));
    const type = ascii(head.subarray(4, 8));
    let size = uint32(head, 0);
    if (size === 1 && head.length === 16) size = uint32(head, 8) * 2 ** 32 + uint32(head, 12);
    if (size === 0) size = fileSize - at; // up to the end
    if (size < 8 || at + size > fileSize || !/^[\x20-\x7e\xa9]{4}$/.test(type)) return null;
    if (WORDY.includes(type)) {
      if (size > MOST) return null;
      const box = read(at, size);
      // An action camera keeps a track of places all through the file.
      if (ascii(box).includes("gpmd")) return null;
      const clean = cleaned(box);
      if (clean) patches.push({ offset: at, bytes: clean });
      if (type === "moov") isVideo = true;
    }
    at += size;
  }
  return isVideo ? patches : null;
}
