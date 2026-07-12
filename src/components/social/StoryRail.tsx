import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useStories } from "@/hooks/useSocial";
import { useMyProfile } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";

export function StoryRail() {
  const router = useRouter();
  const { groups } = useStories();
  const me = useMyProfile();
  const { palette } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-4 px-5 py-1"
    >
      {/* My story / add */}
      <AnimatedPressable
        className="items-center gap-1.5"
        pressScale={0.93}
        haptic="light"
        onPress={() => router.push("/story/new")}
      >
        <View className="relative">
          <Avatar
            uri={me?.avatarUrl}
            name={me?.displayName ?? "Me"}
            size="lg"
          />
          <View
            className="absolute -bottom-0.5 -right-0.5 h-5 w-5 items-center justify-center rounded-full border-2 border-app"
            style={{ backgroundColor: palette.brand }}
          >
            <Plus size={12} color="#FFFFFF" strokeWidth={3} />
          </View>
        </View>
        <AppText variant="micro">Your story</AppText>
      </AnimatedPressable>

      {groups
        .filter((g) => !g.isMine)
        .map((group) => (
          <AnimatedPressable
            key={group.ownerId}
            className="items-center gap-1.5"
            pressScale={0.93}
            haptic="light"
            onPress={() => router.push(`/story/${group.ownerId}`)}
          >
            <Avatar
              uri={group.owner.avatarUrl}
              name={group.owner.displayName}
              size="lg"
              ring
              ringSeen={group.allSeen}
            />
            <AppText variant="micro" numberOfLines={1} className="max-w-[64px]">
              {group.owner.displayName.split(" ")[0]}
            </AppText>
          </AnimatedPressable>
        ))}
    </ScrollView>
  );
}
