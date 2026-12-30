import * as ImagePicker from "expo-image-picker";
import { AppError } from "@/services/errors";

export interface PickedMedia {
  uri: string;
  kind: "photo" | "video";
  aspectRatio: number;
}

const toPicked = (result: ImagePicker.ImagePickerResult): PickedMedia | null => {
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    kind: asset.type === "video" ? "video" : "photo",
    aspectRatio: asset.width && asset.height ? asset.width / asset.height : 1,
  };
};

export async function pickFromLibrary(options?: {
  allowVideo?: boolean;
  aspect?: [number, number];
}): Promise<PickedMedia | null> {
  return toPicked(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: options?.allowVideo ? ["images", "videos"] : ["images"],
      quality: 0.85,
      allowsEditing: !!options?.aspect,
      aspect: options?.aspect,
      videoMaxDuration: 60,
    }),
  );
}

/** For the front of a party. The storage rules hold the size too. */
const CLIP = { seconds: 20, mb: 50 };

/** A few seconds of video, or a message for the user when it is too much. */
export async function pickClip(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["videos"],
    videoMaxDuration: CLIP.seconds,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const seconds = Math.floor((asset.duration ?? 0) / 1000);
  if (seconds > CLIP.seconds) {
    throw new AppError(`That one is ${seconds} seconds long. Pick a video up to ${CLIP.seconds} seconds.`);
  }
  if ((asset.fileSize ?? 0) > CLIP.mb * 1024 * 1024) {
    throw new AppError(`That video is over ${CLIP.mb} MB. Pick a shorter one, or film it in 1080p.`);
  }
  return asset.uri;
}

/** Fails with a message for the user when the camera isn't allowed. */
export async function captureWithCamera(options?: {
  allowVideo?: boolean;
}): Promise<PickedMedia | null> {
  const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) {
    throw new AppError(
      canAskAgain
        ? "Tipsy needs the camera for this. You can also pick a photo from your gallery."
        : "The camera is switched off for Tipsy. Allow it in your phone's settings, or pick a photo from your gallery.",
    );
  }
  return toPicked(
    await ImagePicker.launchCameraAsync({
      mediaTypes: options?.allowVideo ? ["images", "videos"] : ["images"],
      quality: 0.85,
      videoMaxDuration: 30,
    }),
  );
}

/** What was picked just before Android closed the app to make room for the camera. */
export async function recoverPicked(): Promise<PickedMedia | null> {
  const result = await ImagePicker.getPendingResultAsync();
  return result && "canceled" in result ? toPicked(result) : null;
}
