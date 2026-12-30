import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { RotateCw, X } from "lucide-react-native";
import { AnimatedPressable, AppText } from "@/components/ui";
import type { Upload } from "@/hooks/useUploads";
import { useTheme } from "@/theme/ThemeProvider";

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
  const { palette } = useTheme();
  if (uploads.length === 0) return null;
  return (
    <View className="gap-2">
      {uploads.map((u) => (
        <View
          key={u.id}
          className="flex-row items-center gap-3 rounded-lg border border-line bg-surface p-2.5"
        >
          <View className="h-11 w-11 overflow-hidden rounded-md bg-sunken">
            <Image source={{ uri: u.media.uri }} style={{ flex: 1 }} contentFit="cover" />
          </View>
          <View className="flex-1 gap-1.5">
            <AppText variant="captionMedium" className="text-ink" numberOfLines={2}>
              {u.error ?? `Uploading ${u.media.kind}… ${Math.round(u.progress * 100)}%`}
            </AppText>
            {!u.error && (
              <View className="h-1 overflow-hidden rounded-full bg-sunken">
                <View className="h-full bg-brand" style={{ width: `${u.progress * 100}%` }} />
              </View>
            )}
          </View>
          {u.error && (
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="Try this upload again"
              onPress={() => onRetry(u)}
              className="h-11 w-11 items-center justify-center"
            >
              <RotateCw size={18} color={palette.brand} />
            </AnimatedPressable>
          )}
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={u.error ? "Remove this upload" : "Cancel this upload"}
            onPress={() => onRemove(u.id)}
            className="h-11 w-11 items-center justify-center"
          >
            <X size={18} color={palette.inkDim} />
          </AnimatedPressable>
        </View>
      ))}
    </View>
  );
}
