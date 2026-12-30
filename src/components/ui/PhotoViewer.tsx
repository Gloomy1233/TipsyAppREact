import React from "react";
import { Modal, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton } from "./IconButton";
import { copy } from "@/copy";

export interface PhotoViewerProps {
  /** The photo, or null when it is closed. */
  url: string | null;
  label: string;
  onClose: () => void;
}

/** One photo from edge to edge, nothing cut off. Tap anywhere, or go back. */
export function PhotoViewer({ url, label, onClose }: PhotoViewerProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={url !== null} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <StatusBar style="light" />
      <Pressable accessibilityRole="button" accessibilityLabel={copy.photoViewer.close(label)} className="flex-1 bg-black" onPress={onClose}>
        {url ? (
          <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" accessible={false} />
        ) : null}
      </Pressable>
      <View className="absolute right-4" style={{ top: insets.top + 6 }}>
        <IconButton icon="close" label={copy.photoViewer.closeOnly} look="glass" onPress={onClose} />
      </View>
    </Modal>
  );
}
