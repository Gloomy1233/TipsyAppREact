import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { AppText, IconButton } from "@/components/ui";
import type { Upload } from "@/hooks/useUploads";
import { copy } from "@/copy";

/** What is still on its way to the wall, and what didn't make it. */
export function UploadTray({
  uploads,
  onRetry,
  onRemove,
}: {
  uploads: Upload[];
  onRetry: (upload: Upload) => void;
  onRemove: (id: number) => void;
}) {
  if (uploads.length === 0) return null;
  return (
    <View className="gap-2">
      {uploads.map((u) => (
        <View
          key={u.id}
          className="flex-row items-center gap-3 rounded-lg border border-edge bg-surface p-2.5"
        >
          <View className="h-11 w-11 overflow-hidden rounded-md bg-sunken">
            <Image source={{ uri: u.media.uri }} style={{ flex: 1 }} contentFit="cover" />
          </View>
          <View className="flex-1 gap-1.5">
            <AppText variant="captionMedium" className="text-ink" numberOfLines={2}>
              {u.error ?? copy.uploadTray.uploading(u.media.kind, Math.round(u.progress * 100))}
            </AppText>
            {!u.error && (
              <View className="h-1.5 overflow-hidden rounded-full bg-sunken">
                <View className="h-full bg-brand-mark" style={{ width: `${u.progress * 100}%` }} />
              </View>
            )}
          </View>
          {u.error && (
            <IconButton
              icon="retry"
              label={copy.uploadTray.tryThisUploadAgain}
              look="plain"
              size={44}
              onPress={() => onRetry(u)}
            />
          )}
          <IconButton
            icon="close"
            label={u.error ? copy.uploadTray.removeThisUpload : copy.uploadTray.cancelThisUpload}
            look="plain"
            size={44}
            onPress={() => onRemove(u.id)}
          />
        </View>
      ))}
    </View>
  );
}
