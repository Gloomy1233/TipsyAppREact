import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { createVideoPlayer, type VideoPlayer } from "expo-video";
import { AppError } from "./errors";
import { copy } from "@/copy";

const PATIENCE_MS = 10_000;

const loaded = (player: VideoPlayer) =>
  new Promise<void>((resolve, reject) => {
    const settle = (status: VideoPlayer["status"]) => {
      if (status !== "readyToPlay" && status !== "error") return false;
      clearTimeout(timer);
      sub.remove();
      if (status === "readyToPlay") resolve();
      else reject(new AppError(copy.errors.thatVideoDoesntPlay));
      return true;
    };
    const timer = setTimeout(() => settle("error"), PATIENCE_MS);
    const sub = player.addListener("statusChange", ({ status }) => settle(status));
    settle(player.status);
  });

/** One picture out of a video on the phone, for the places where it doesn't play. */
export async function videoStill(uri: string, maxPx = 1600): Promise<string> {
  const player = createVideoPlayer(uri);
  try {
    await loaded(player);
    // Not the very first one, which is often black.
    const [frame] = await player.generateThumbnailsAsync(Math.min(1, (player.duration || 0) / 3), {
      maxWidth: maxPx,
      maxHeight: maxPx,
    });
    const image = await ImageManipulator.manipulate(frame).renderAsync();
    return (await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })).uri;
  } finally {
    player.release();
  }
}
