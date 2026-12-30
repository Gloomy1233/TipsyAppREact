import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";
import { copy } from "@/copy";

/** Someone in a list. The row opens their profile, `right` is what else you can do. */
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
  /** Next to the row, not in it: a button inside a button can't be reached by a screen reader. */
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const under = subtitle ?? (handle ? `@${handle}` : null);
  return (
    <View className="flex-row items-center gap-3">
      <AnimatedPressable
        accessibilityLabel={under ? `${name}. ${under}` : name}
        accessibilityHint={copy.common.opensTheirProfile}
        pressScale={1}
        pressOpacity={0.6}
        onPress={() => router.push(`/user/${userId}`)}
        className="flex-1 flex-row items-center gap-3 py-2.5"
      >
        <Avatar uri={avatarUrl} name={name} size="md" verified={verified} />
        <View className="flex-1">
          <AppText variant="bodySemibold" numberOfLines={2}>
            {name}
          </AppText>
          {under ? (
            <AppText variant="caption" numberOfLines={2}>
              {under}
            </AppText>
          ) : null}
        </View>
      </AnimatedPressable>
      {right}
    </View>
  );
}
