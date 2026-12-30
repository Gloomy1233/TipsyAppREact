import React from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Door } from "@/components/door/Door";
import { PartyDoor } from "@/components/door/PartyDoor";
import { Icon } from "@/components/icons/Icon";
import { useAction } from "@/hooks/useAction";
import { isFirebaseConfigured } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { AppText, Button } from "@/components/ui";

const HERO =
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=1000&auto=format&fit=crop";

/** Three doors on a street, and the middle one opens onto a party. That is the whole app. */
export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const demo = useAction(useAuthStore.getState().signInAsDemo, { title: "The demo won't open" });

  const middle = Math.min(width * 0.52, height * 0.28);
  const side = middle * 0.62;

  return (
    <ScrollView
      className="flex-1 bg-app"
      bounces={false}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 20 }}
    >
      <View
        className="flex-1 flex-row items-end justify-center gap-4 overflow-hidden bg-brand-soft"
        style={{ paddingTop: insets.top + 32, minHeight: middle * 1.5 + insets.top + 32 }}
      >
        <Door size={side} paint="pool" sign={<Icon name="pool" size={side * 0.4} onPaint />} style={{ marginBottom: -side * 0.2 }} />
        <PartyDoor category="house" coverUrl={HERO} width={middle} height={middle * 1.5} swings />
        <Door
          size={side}
          paint="pistachio"
          sign={<Icon name="games" size={side * 0.4} onPaint />}
          style={{ marginBottom: -side * 0.2 }}
        />
      </View>

      <View className="gap-7 px-6 pt-7">
        <View className="gap-2">
          <AppText variant="hero" className="text-[60px] leading-[58px]">
            Tipsy
          </AppText>
          <AppText variant="heading">Behind one of these doors is your night</AppText>
          <AppText className="text-ink-dim">
            Find parties near you and ask for a spot. The address opens when the host lets you in.
          </AppText>
        </View>
        <View className="gap-3">
          <Button
            title="Create account"
            size="lg"
            fullWidth
            onPress={() => router.push("/(auth)/register")}
          />
          <Button
            title="I already have an account"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => router.push("/(auth)/login")}
          />
          <Button
            title="Explore the demo city"
            variant="ghost"
            size="lg"
            fullWidth
            loading={demo.busy}
            onPress={() => demo.run()}
          />
          {isFirebaseConfigured && (
            <AppText variant="caption" className="text-center">
              The demo is a made-up Athens. No account needed.
            </AppText>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
