import { copy } from "@/copy";
import { AppError } from "./errors";

const PATIENCE_MS = 10_000;

const next = (video: HTMLVideoElement, event: "loadeddata" | "seeked") =>
  new Promise<void>((resolve, reject) => {
    const broken = () => reject(new AppError(copy.errors.thatVideoDoesntPlay));
    setTimeout(broken, PATIENCE_MS);
    video.addEventListener(event, () => resolve(), { once: true });
    video.addEventListener("error", broken, { once: true });
  });

/** One picture out of a video, drawn by the browser itself. */
export async function videoStill(uri: string, maxPx = 1600): Promise<string> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const ready = next(video, "loadeddata");
  video.src = uri;
  await ready;
  // Not the very first one, which is often black.
  const there = next(video, "seeked");
  video.currentTime = Math.min(1, (video.duration || 0) / 3);
  await there;

  const scale = Math.min(1, maxPx / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
  const picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!picture) throw new AppError(copy.errors.thatVideoDoesntPlay);
  return URL.createObjectURL(picture);
}
