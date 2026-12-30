import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Icon } from "@/components/icons/Icon";
import { useStories } from "@/hooks/useSocial";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";

export function StoryRail() {
  const router = useRouter();
  const { groups, error, retry } = useStories();
  const me = useMyProfile();
  const myId = useMyUserId();
  const mine = groups.find((g) => g.isMine);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-4 px-5 py-1"
    >
      {/* Own story: tap ring to view, + to add another */}
      <View className="items-center gap-1.5">
        <View className="relative">
          <AnimatedPressable
            pressScale={0.93}
            haptic="light"
            accessibilityLabel={mine ? "Your story" : "Add a story"}
            onPress={() =>
              mine
                ? router.push(`/story/${myId}`)
                : router.push("/story/new")
            }
          >
            <Avatar
              uri={me?.avatarUrl}
              name={me?.displayName ?? "Me"}
              size="lg"
              ring={Boolean(mine)}
              ringSeen={mine?.allSeen}
            />
          </AnimatedPressable>
          <AnimatedPressable
            accessibilityLabel="Add to your story"
            onPress={() => router.push("/story/new")}
            haptic="light"
            pressScale={0.9}
            hitSlop={14}
            className="absolute -bottom-1 -right-1 h-6 w-6 items-center justify-center rounded-xs border-2 border-app bg-brand"
          >
            <Icon name="plus" size={14} strokeWidth={3} onPaint />
          </AnimatedPressable>
        </View>
        <AppText variant="micro" className="text-ink-dim">
          {mine ? "Your story" : "Add story"}
        </AppText>
      </View>

      {groups
        .filter((g) => !g.isMine)
        .map((group) => (
          <AnimatedPressable
            key={group.ownerId}
            accessibilityLabel={`${group.owner.displayName}'s story${group.allSeen ? ", seen" : ""}`}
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
            <AppText variant="micro" numberOfLines={1} className="max-w-[72px] text-ink-dim">
              {group.owner.displayName.split(" ")[0]}
            </AppText>
          </AnimatedPressable>
        ))}
      {error && groups.length === 0 ? (
        <AnimatedPressable
          accessibilityRole="button"
          onPress={retry}
          className="justify-center rounded-lg border border-line bg-surface px-4"
        >
          <AppText variant="captionMedium">Stories didn&apos;t load</AppText>
          <AppText variant="micro" className="text-brand">
            Try again
          </AppText>
        </AnimatedPressable>
      ) : null}
    </ScrollView>
  );
}
