import React, { useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Door } from "@/components/door/Door";
import { Icon, type IconName } from "@/components/icons/Icon";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { getApi } from "@/services/api";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import { duration } from "@/theme/motion";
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
const STEPS: Step[] = ["role", "interests", "location"];

export default function Onboarding() {
  const { userId, finishOnboarding, signOut } = useAuthStore();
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
    icon: IconName;
  }[] = [
    {
      value: "guest",
      title: "I'm here to party",
      caption: "Discover events, request spots, meet people",
      icon: "disco",
    },
    {
      value: "host",
      title: "I throw the parties",
      caption: "Create events, manage guest lists, build a following",
      icon: "party",
    },
    {
      value: "both",
      title: "Both, obviously",
      caption: "Host legendary nights and crash everyone else's",
      icon: "star",
    },
  ];

  return (
    <Screen scroll safeBottom>
      <View
        accessible
        accessibilityLabel={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}
        className="mb-8 mt-4 flex-row gap-1.5"
      >
        {STEPS.map((s, i) => (
          <View
            key={s}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              i <= STEPS.indexOf(step) ? "bg-brand" : "bg-sunken",
            )}
          />
        ))}
      </View>

      {step === "role" && (
        <Animated.View entering={FadeIn.duration(duration.quick)}>
          <AppText variant="title">How will you Tipsy?</AppText>
          <AppText variant="caption" className="mt-1">
            You can switch anytime. Most people end up doing both.
          </AppText>
          <View className="mt-8 gap-3">
            {roles.map((r) => {
              const mine = role === r.value;
              return (
                <AnimatedPressable
                  key={r.value}
                  accessibilityRole="radio"
                  accessibilityLabel={`${r.title}. ${r.caption}`}
                  accessibilityState={{ checked: mine }}
                  onPress={() => setRole(r.value)}
                  haptic="light"
                  className={cn(
                    "flex-row items-center gap-4 rounded-lg border-2 p-4",
                    mine ? "border-brand bg-brand-soft" : "border-line bg-surface",
                  )}
                >
                  <Icon name={r.icon} size={32} active={mine} />
                  <View className="flex-1">
                    <AppText variant="subheading">{r.title}</AppText>
                    <AppText variant="caption">{r.caption}</AppText>
                  </View>
                  {mine ? <Icon name="check" size={22} playOnMount /> : null}
                </AnimatedPressable>
              );
            })}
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
        <Animated.View entering={FadeIn.duration(duration.quick)}>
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
                icon={c.icon}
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
                icon={m.icon}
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
        <Animated.View entering={FadeIn.duration(duration.quick)}>
          <AppText variant="title">Parties near you</AppText>
          <AppText variant="caption" className="mt-1">
            Tipsy uses your location to surface what&apos;s happening around
            you. Exact addresses stay hidden until hosts approve you, yours
            included.
          </AppText>

          <View className="mt-8 flex-row items-end justify-center gap-5 py-6">
            <Door size={64} paint="lilac" sign={<Icon name="disco" size={26} onPaint />} />
            <Door size={88} paint="coral" state="ajar" sign={<Icon name="place" size={34} onPaint />} />
            <Door size={64} paint="pool" sign={<Icon name="pool" size={26} onPaint />} />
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
