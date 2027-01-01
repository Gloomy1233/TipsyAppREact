import { File, Paths } from "expo-file-system";
import { copy } from "@/copy";
import { hidePlace } from "@/utils/videoPlace";
import { AppError } from "../errors";

export interface CleanVideo {
  uri: string;
  /** Once it is uploaded, or couldn't be. */
  drop: () => void;
}

/**
 * A copy of the video that doesn't say where it was filmed. Reads only the
 * index of the file, so a long video doesn't have to fit in memory.
 */
export async function cleanVideo(uri: string): Promise<CleanVideo> {
  const local = new File(Paths.cache, `upload_${Date.now()}.mp4`);
  new File(uri).copy(local);
  const handle = local.open();
  try {
    const patches = hidePlace((offset, length) => {
      handle.offset = offset;
      return handle.readBytes(length);
    }, local.size);
    if (!patches) throw new AppError(copy.errors.thatVideoCantBe);
    for (const { offset, bytes } of patches) {
      handle.offset = offset;
      handle.writeBytes(bytes);
    }
  } catch (e) {
    handle.close();
    local.delete();
    throw e;
  }
  handle.close();
  return { uri: local.uri, drop: () => local.delete() };
}
