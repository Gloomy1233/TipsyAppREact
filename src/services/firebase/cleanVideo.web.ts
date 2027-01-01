import { copy } from "@/copy";
import { hidePlace } from "@/utils/videoPlace";
import { AppError } from "../errors";
import type { CleanVideo } from "./cleanVideo";

/** As on the phone, but a browser has no files to open: the whole video is read. */
export async function cleanVideo(uri: string): Promise<CleanVideo> {
  const bytes = new Uint8Array(await (await fetch(uri)).arrayBuffer());
  const patches = hidePlace((offset, length) => bytes.slice(offset, offset + length), bytes.length);
  if (!patches) throw new AppError(copy.errors.thatVideoCantBe);
  for (const patch of patches) bytes.set(patch.bytes, patch.offset);
  const clean = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
  return { uri: clean, drop: () => URL.revokeObjectURL(clean) };
}
