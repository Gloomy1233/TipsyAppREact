/** Putting photos and videos in Storage. */
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { hidePlace } from "@/utils/videoPlace";
import type { UploadOptions } from "../api/types";
import { AppError } from "../errors";
import { getFbStorage } from "./app";

export const PHOTO_PX = 1600;
export const AVATAR_PX = 512;
export const THUMB_PX = 400;

const MB = 1024 * 1024;
const VIDEO_MAX_MB = 100;

/**
 * Draws the photo again, at most `maxPx` on its long side. A phone photo is
 * several MB and can carry the exact place it was taken; the copy is a few
 * hundred KB and carries nothing.
 */
export async function preparePhoto(uri: string, maxPx: number): Promise<string> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = original;
  const image =
    Math.max(width, height) <= maxPx
      ? original
      : await ImageManipulator.manipulate(original)
          .resize(width >= height ? { width: maxPx } : { height: maxPx })
          .renderAsync();
  return (await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })).uri;
}

/**
 * A copy of the video that doesn't say where it was filmed. Reads only the
 * index of the file, so a long video doesn't have to fit in memory.
 */
export function prepareVideo(uri: string): File {
  const copy = new File(Paths.cache, `upload_${Date.now()}.mp4`);
  new File(uri).copy(copy);
  const handle = copy.open();
  try {
    const patches = hidePlace((offset, length) => {
      handle.offset = offset;
      return handle.readBytes(length);
    }, copy.size);
    if (!patches) throw new AppError("That video can't be used here. Pick an MP4 or MOV from your phone.");
    for (const { offset, bytes } of patches) {
      handle.offset = offset;
      handle.writeBytes(bytes);
    }
  } catch (e) {
    handle.close();
    copy.delete();
    throw e;
  }
  handle.close();
  return copy;
}

/** Reads a file on the phone. `fetch` can't do this for every kind of address on Android. */
function readFile(uri: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const unreadable = () =>
      reject(new AppError("Couldn't open that file. Pick another one."));
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const blob = xhr.response as Blob | null;
      if (blob?.size) resolve(blob);
      else unreadable();
    };
    xhr.onerror = unreadable;
    xhr.responseType = "blob";
    xhr.open("GET", uri, true);
    xhr.send(null);
  });
}

interface UploadInput {
  uri: string;
  path: string;
  ownerId: string;
  kind?: "photo" | "video";
}

/** Uploads a file and returns its address. Gives up when the signal is gone for a while. */
export async function uploadFile(input: UploadInput, options?: UploadOptions): Promise<string> {
  if (input.kind !== "video") return send(input, options);
  const clean = prepareVideo(input.uri);
  try {
    return await send({ ...input, uri: clean.uri }, options);
  } finally {
    clean.delete();
  }
}

async function send(
  { uri, path, ownerId, kind = "photo" }: UploadInput,
  { onProgress, signal }: UploadOptions = {},
): Promise<string> {
  const blob = await readFile(uri);
  if (blob.size > VIDEO_MAX_MB * MB) {
    throw new AppError(`That video is over ${VIDEO_MAX_MB} MB. Trim it and try again.`);
  }
  const storage = getFbStorage();
  // The default is ten minutes of silence.
  storage.maxUploadRetryTime = kind === "video" ? 180_000 : 45_000;
  const target = ref(storage, path);
  const task = uploadBytesResumable(target, blob, {
    contentType: kind === "video" ? "video/mp4" : "image/jpeg",
    customMetadata: { ownerId },
  });
  const cancel = () => task.cancel();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  try {
    await new Promise<void>((resolve, reject) => {
      task.on(
        "state_changed",
        (s) => onProgress?.(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0),
        reject,
        () => resolve(),
      );
    });
  } finally {
    signal?.removeEventListener("abort", cancel);
  }
  return getDownloadURL(target);
}

/** Resizes, cleans and uploads a photo. */
export async function uploadPhoto(
  input: Omit<UploadInput, "kind"> & { maxPx?: number },
  options?: UploadOptions,
): Promise<string> {
  const uri = await preparePhoto(input.uri, input.maxPx ?? PHOTO_PX);
  return uploadFile({ ...input, uri }, options);
}
