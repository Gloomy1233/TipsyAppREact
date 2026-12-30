import React, { useState } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeInRight } from "react-native-reanimated";
import { MapPin, PartyPopper, Users } from "lucide-react-native";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { getApi } from "@/services/api";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import { useTheme } from "@/theme/ThemeProvider";
import type { UserRole } from "@/types/models";
import {
  AnimatedPressable,
  AppText,
  Button,
  Chip,
  Screen,
} from "@/components/ui";
import { cn } from "@/utils/cn";

type Step = "role" | "interests" | "location";

export default function Onboarding() {
  const { userId, finishOnboarding, signOut } = useAuthStore();
  const { palette } = useTheme();
  const requestLocation = useLocationStore((s) => s.request);
  const [step, setStep] = useState<Step>("role");
  const [role, setRole] = useState<UserRole>("both");
  const [selected, setSelected] = useState<string[]>([]);

  const toggleInterest = (label: string) =>
    setSelected((prev) =>
      prev.includes(label)
        ? prev.filter((x) => x !== label)
        : prev.length < 8
          ? [...prev, label]
          : prev,
    );

  const finish = useAction(
    async (withLocation: boolean) => {
      if (withLocation) await requestLocation();
      if (userId) await getApi().updateProfile(userId, { role, interests: selected });
      finishOnboarding();
    },
    { title: "Couldn't save that" },
  );
  const leave = useAction(signOut);

  const roles: {
    value: UserRole;
    title: string;
    caption: string;
    emoji: string;
  }[] = [
    {
      value: "guest",
      title: "I'm here to party",
      caption: "Discover events, request spots, meet people",
      emoji: "🕺",
    },
    {
      value: "host",
      title: "I throw the parties",
      caption: "Create events, manage guest lists, build a following",
      emoji: "🎉",
    },
    {
      value: "both",
      title: "Both, obviously",
      caption: "Host legendary nights and crash everyone else's",
      emoji: "🔥",
    },
  ];

  return (
    <Screen scroll safeBottom>
      {/* Progress dots */}
      <View className="mb-8 mt-2 flex-row gap-1.5">
        {(["role", "interests", "location"] as Step[]).map((s) => (
          <View
            key={s}
            className={cn(
              "h-1 flex-1 rounded-full",
              step === s ? "bg-brand" : "bg-sunken",
            )}
          />
        ))}
      </View>

      {step === "role" && (
        <Animated.View entering={FadeInRight.springify().damping(18)}>
          <AppText variant="title">How will you Tipsy?</AppText>
          <AppText variant="caption" className="mt-1">
            You can switch anytime — most people end up doing both.
          </AppText>
          <View className="mt-8 gap-3">
            {roles.map((r, i) => (
              <Animated.View
                key={r.value}
                entering={FadeInDown.delay(120 + i * 90).springify().damping(16)}
              >
                <AnimatedPressable
                  onPress={() => setRole(r.value)}
                  haptic="light"
                  className={cn(
                    "flex-row items-center gap-4 rounded-lg border-2 bg-surface p-4",
                    role === r.value ? "border-brand" : "border-line",
                  )}
                >
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-brand-soft">
                    <AppText style={{ fontSize: 22 }}>{r.emoji}</AppText>
                  </View>
                  <View className="flex-1">
                    <AppText variant="subheading">{r.title}</AppText>
                    <AppText variant="caption">{r.caption}</AppText>
                  </View>
                  <View
                    className={cn(
                      "h-5 w-5 rounded-full border-2",
                      role === r.value
                        ? "border-brand bg-brand"
                        : "border-line-strong",
                    )}
                  />
                </AnimatedPressable>
              </Animated.View>
            ))}
          </View>
          <Button
            title="Continue"
            size="lg"
            fullWidth
            className="mt-8"
            onPress={() => setStep("interests")}
          />
        </Animated.View>
      )}

      {step === "interests" && (
        <Animated.View entering={FadeInRight.springify().damping(18)}>
          <AppText variant="title">Pick your vibe</AppText>
          <AppText variant="caption" className="mt-1">
            We&apos;ll tune your feed. Choose up to 8.
          </AppText>

          <AppText variant="label" className="mb-3 mt-8">
            Party types
          </AppText>
          <View className="flex-row flex-wrap gap-2">
            {EVENT_CATEGORIES.map((c) => (
              <Chip
                key={c.id}
                label={c.label}
                emoji={c.emoji}
                selected={selected.includes(c.label)}
                onPress={() => toggleInterest(c.label)}
              />
            ))}
          </View>

          <AppText variant="label" className="mb-3 mt-6">
            Music
          </AppText>
          <View className="flex-row flex-wrap gap-2">
            {MUSIC_GENRES.map((m) => (
              <Chip
                key={m.id}
                label={m.label}
                emoji={m.emoji}
                selected={selected.includes(m.label)}
                onPress={() => toggleInterest(m.label)}
              />
            ))}
          </View>

          <Button
            title={
              selected.length > 0
                ? `Continue with ${selected.length} picked`
                : "Continue"
            }
            size="lg"
            fullWidth
            className="mt-8"
            onPress={() => setStep("location")}
          />
        </Animated.View>
      )}

      {step === "location" && (
        <Animated.View entering={FadeInRight.springify().damping(18)}>
          <AppText variant="title">Parties near you</AppText>
          <AppText variant="caption" className="mt-1">
            Tipsy uses your location to surface what&apos;s happening around
            you. Exact addresses stay hidden until hosts approve you — yours
            included.
          </AppText>

          <View className="mt-10 items-center gap-6 py-6">
            <View className="h-24 w-24 items-center justify-center rounded-full bg-brand-soft">
              <MapPin size={44} color={palette.brand} />
            </View>
            <View className="flex-row gap-8">
              <View className="items-center gap-1">
                <PartyPopper size={20} color={palette.accent} />
                <AppText variant="micro">Nearby feed</AppText>
              </View>
              <View className="items-center gap-1">
                <Users size={20} color={palette.accent} />
                <AppText variant="micro">Friends&apos; plans</AppText>
              </View>
            </View>
          </View>

          <View className="mt-6 gap-3">
            <Button
              title="Enable location"
              size="lg"
              fullWidth
              loading={finish.busy}
              onPress={() => finish.run(true)}
            />
            <Button
              title="Maybe later"
              variant="ghost"
              fullWidth
              disabled={finish.busy}
              onPress={() => finish.run(false)}
            />
            <Button
              title="Sign out"
              variant="ghost"
              size="sm"
              disabled={finish.busy}
              loading={leave.busy}
              onPress={() => leave.run()}
            />
          </View>
        </Animated.View>
      )}
    </Screen>
  );
}
