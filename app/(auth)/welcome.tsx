import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { PartyPopper } from "lucide-react-native";
import { getApi, setPreferDemoBackend } from "@/services/api";
import { isFirebaseConfigured } from "@/services/firebase/config";
import { useAuthStore } from "@/store/authStore";
import { useToast } from "@/components/ui";
import { AppText, Button } from "@/components/ui";

const HERO =
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=1400&auto=format&fit=crop";

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [demoLoading, setDemoLoading] = React.useState(false);

  const useLiveBackend = () => {
    setPreferDemoBackend(false);
    useAuthStore.getState().restart();
  };

  const enterDemo = async () => {
    try {
      setDemoLoading(true);
      setPreferDemoBackend(true);
      useAuthStore.getState().restart();
      await getApi().signInAsDemo();
      router.replace("/(auth)/onboarding");
    } catch (e) {
      toast.show("error", "Demo unavailable", (e as Error).message);
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-[#0A0A14]">
      <Image
        source={{ uri: HERO }}
        style={{ position: "absolute", width: "100%", height: "100%" }}
        contentFit="cover"
      />
      <LinearGradient
        colors={[
          "rgba(10,10,20,0.25)",
          "rgba(10,10,20,0.55)",
          "rgba(10,10,20,0.97)",
        ]}
        locations={[0, 0.5, 0.86]}
        className="absolute inset-0"
      />

      <View
        className="flex-1 justify-end px-6"
        style={{ paddingBottom: insets.bottom + 28 }}
      >
        <Animated.View
          entering={FadeInDown.delay(120).springify().damping(16)}
          className="mb-3 h-14 w-14 items-center justify-center rounded-2xl bg-white/10 border border-white/20"
        >
          <PartyPopper size={28} color="#F0479C" />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(220).springify().damping(16)}>
          <AppText variant="hero" className="text-white">
            Tipsy
          </AppText>
          <AppText variant="hero" className="text-white/90 -mt-2">
            Find your night.
          </AppText>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(320).springify().damping(16)}>
          <AppText variant="body" className="mt-3 text-white/70">
            House parties, rooftops, boats and beach bonfires near you.
            Request a spot, unlock the address, live the night — all in one
            app.
          </AppText>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(460).springify().damping(16)}
          className="mt-8 gap-3"
        >
          <Button
            title="Create account"
            size="lg"
            fullWidth
            onPress={() => {
              useLiveBackend();
              router.push("/(auth)/register");
            }}
          />
          <Button
            title="I already have an account"
            variant="glass"
            size="lg"
            fullWidth
            onPress={() => {
              useLiveBackend();
              router.push("/(auth)/login");
            }}
          />
          <Button
            title="Explore the demo city"
            variant="glass"
            size="lg"
            fullWidth
            loading={demoLoading}
            onPress={enterDemo}
          />
          {isFirebaseConfigured && (
            <AppText variant="caption" className="text-center text-white/50">
              Demo uses the bundled Athens sample — no account needed.
            </AppText>
          )}
        </Animated.View>
      </View>
    </View>
  );
}
