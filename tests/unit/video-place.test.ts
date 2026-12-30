import { hidePlace } from "@/utils/videoPlace";

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const text = (data: Uint8Array) => String.fromCharCode(...data);
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((p) => [...p]));
const size = (n: number) => Uint8Array.from([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]);
const box = (type: string, ...content: Uint8Array[]) => {
  const inside = join(...content);
  return join(size(inside.length + 8), bytes(type), inside);
};
const ftyp = box("ftyp", bytes("isom0000"));

/** The file after the app has been over it, or null when it was refused. */
function cleaned(file: Uint8Array) {
  const patches = hidePlace((offset, length) => file.slice(offset, offset + length), file.length);
  if (!patches) return null;
  const out = file.slice();
  patches.forEach((p) => out.set(p.bytes, p.offset));
  return out;
}

test("the place Android and Apple write into a video is gone, and nothing moved", () => {
  const picture = box("mdat", bytes("+37.9715+023.7267/ is picture here, not a place"));
  const file = join(
    ftyp,
    picture,
    box("moov", box("mvhd", bytes("1234")), box("udta", box("\xa9xyz", bytes("\0\x12\x15\xc7+37.9715+023.7267/")))),
    box("meta", bytes("com.apple.quicktime.location.ISO6709 +37.9715+023.7267+089.123/ made by a phone")),
  );
  const out = cleaned(file)!;
  expect(out).toHaveLength(file.length);
  expect(text(out)).toContain("+00.0000+000.0000/");
  expect(text(out)).toContain("+00.0000+000.0000+000.000/ made by a phone");
  // Only the picture still has those digits, untouched.
  expect(text(out).split("37.9715")).toHaveLength(2);
  expect(text(out)).toContain(text(picture));
  expect(text(out)).toContain("mvhd1234");
});

test("a place kept as numbers or in XMP goes too", () => {
  const loci = box("loci", bytes("\0\0\0\0"), bytes("en"), bytes("Voulis 24\0"), size(0x0017b6a0), size(0x0025f8b0));
  const xmp = bytes('<x exif:GPSLatitude="37,58.29N" exif:GPSLongitude="23,43.6E"/><exif:GPSAltitude>890/10</exif:GPSAltitude>');
  const out = text(cleaned(join(ftyp, box("moov", box("udta", loci)), box("uuid", xmp)))!);
  expect(out).not.toMatch(/Voulis|loci|37,58|23,43|890/);
  expect(out).toContain('exif:GPSLatitude="00,00.00N"');
});

test("a video without a place stays exactly as it was", () => {
  const file = join(ftyp, box("moov", bytes("2026-12-30T21:00:00+0200 +1/")), box("mdat", bytes("....")));
  expect(cleaned(file)).toEqual(file);
});

test("very long boxes and boxes up to the end are followed", () => {
  const place = bytes("+37.9715+023.7267/");
  const long = join(size(1), bytes("mdat"), size(0), size(20), bytes("...."));
  const last = join(size(0), bytes("moov"), place);
  expect(text(cleaned(join(ftyp, long, last))!)).not.toContain("37.9715");
});

test("what can't be checked isn't sent", () => {
  expect(cleaned(bytes("just some words, not a video"))).toBeNull();
  // No index, cut off in the middle, and an action camera's track of places.
  expect(cleaned(join(ftyp, box("mdat", bytes("...."))))).toBeNull();
  expect(cleaned(join(ftyp, box("moov", bytes("........"))).slice(0, -4))).toBeNull();
  expect(cleaned(join(ftyp, box("moov", bytes("gpmd"))))).toBeNull();
});
