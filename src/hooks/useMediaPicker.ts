import * as ImagePicker from "expo-image-picker";

export interface PickedMedia {
  uri: string;
  kind: "photo" | "video";
  aspectRatio: number;
}

const toPicked = (asset: ImagePicker.ImagePickerAsset): PickedMedia => ({
  uri: asset.uri,
  kind: asset.type === "video" ? "video" : "photo",
  aspectRatio:
    asset.width && asset.height ? asset.width / asset.height : 1,
});

export async function pickFromLibrary(options?: {
  allowVideo?: boolean;
  aspect?: [number, number];
}): Promise<PickedMedia | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: options?.allowVideo ? ["images", "videos"] : ["images"],
    quality: 0.85,
    allowsEditing: !!options?.aspect,
    aspect: options?.aspect,
    videoMaxDuration: 60,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return toPicked(result.assets[0]);
}

export async function captureWithCamera(options?: {
  allowVideo?: boolean;
}): Promise<PickedMedia | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: options?.allowVideo ? ["images", "videos"] : ["images"],
    quality: 0.85,
    videoMaxDuration: 30,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return toPicked(result.assets[0]);
}
