import makeQr from "qrcode-generator";
import type { NeighbourNote, NeighbourSignal } from "@/types/models";
import { copy } from "@/copy";
import { signalSlot } from "./night";

/** Where the page for neighbours is. Empty until the owner publishes it: docs/renewal/NEEDS-YOU.md. */
export const NEIGHBOUR_PAGE = (process.env.EXPO_PUBLIC_NEIGHBOUR_URL ?? "").trim();

/** Behind a #, so that the token never reaches a server's log. */
export const neighbourUrl = (token: string, page = NEIGHBOUR_PAGE): string | null =>
  /^https?:\/\/\S+$/.test(page) ? `${page.replace(/#.*$/, "")}#${token}` : null;

/** A QR code as one path, one unit to a square, with the empty edge that cameras need. */
export function qrPath(text: string): { size: number; d: string } {
  const qr = makeQr(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const EDGE = 4;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + EDGE} ${y + EDGE}h1v1h-1z`;
  return { size: n + 2 * EDGE, d };
}

/** The sheet of paper. No name, floor, title or street: only a time and the code. */
export function liftNoteHtml(until: string, url: string): string {
  const { size, d } = qrPath(url);
  const half = ({ lang, music, tooLoud }: { lang: string; music: string; tooLoud: string }) =>
    `<section lang="${lang}"><h1>${music}</h1><p>${tooLoud}</p></section>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>-</title><style>
@page { margin: 18mm } body { font-family: sans-serif; text-align: center; color: black }
h1 { font-size: 34pt; margin: 0 0 6mm } p { font-size: 17pt; line-height: 1.4; margin: 0 auto 10mm; max-width: 150mm } svg { width: 80mm; height: 80mm; margin: 4mm 0 10mm }
</style></head><body>${half(copy.liftNote.greek(until))}<svg viewBox="0 0 ${size} ${size}"><path d="${d}"/></svg>${half(copy.liftNote.english(until))}</body></html>`;
}

export type NeighbourView =
  | { kind: "gone" | "early" | "over" | "resting" }
  | { kind: "open"; /** What was said in these ten minutes. */ said: NeighbourSignal | null; seen: boolean };

/** What the page says. `web/neighbour/index.html` decides the same way. */
export function neighbourView(note: NeighbourNote | null, signals: NeighbourSignal[], now: number): NeighbourView {
  if (!note) return { kind: "gone" };
  if (note.endsAt <= now) return { kind: "over" };
  if (note.closed) return { kind: "gone" };
  if (note.startsAt > now) return { kind: "early" };
  const said = signals.find((s) => signalSlot(s.at) === signalSlot(now)) ?? null;
  if ((note.mutedUntil ?? 0) > now) return { kind: "resting" };
  return { kind: "open", said, seen: !!said && (note.seenAt ?? 0) >= said.at };
}
