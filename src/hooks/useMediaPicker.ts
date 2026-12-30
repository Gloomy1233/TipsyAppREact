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
