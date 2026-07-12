import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";

export function UserRow({
  userId,
  name,
  handle,
  avatarUrl,
  subtitle,
  verified,
  right,
}: {
  userId: string;
  name: string;
  handle?: string;
  avatarUrl: string | null;
  subtitle?: string;
  verified?: boolean;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <AnimatedPressable
      pressScale={0.98}
      onPress={() => router.push(`/user/${userId}`)}
      className="flex-row items-center gap-3 py-2.5"
    >
      <Avatar uri={avatarUrl} name={name} size="md" verified={verified} />
      <View className="flex-1">
        <AppText variant="bodySemibold" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {subtitle ?? (handle ? `@${handle}` : "")}
        </AppText>
      </View>
      {right}
    </AnimatedPressable>
  );
}
