import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TWO_COLUMNS, useFrame } from "@/hooks/useFrame";
import { Door } from "@/components/door/Door";
import { PartyDoor } from "@/components/door/PartyDoor";
import { Icon } from "@/components/icons/Icon";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { AppText, Button } from "@/components/ui";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { useMaterial } from "@/theme/ThemeProvider";
import { copy } from "@/copy";
import { cn } from "@/utils/cn";

const HERO =
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=1000&auto=format&fit=crop";

/** Three doors on a street, and the middle one opens onto a party. That is the whole app. */
export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const frame = useFrame();
  const { height } = frame;
  // In a wide window the street stands beside the words.
  const beside = frame.width >= TWO_COLUMNS;
  const width = beside ? frame.width * 0.55 : frame.width;
  const demo = useAction(useAuthStore.getState().signInAsDemo, { title: copy.welcome.theDemoWontOpen });

  const material = useMaterial();
  const middle = Math.min(width * 0.52, height * (beside ? 0.42 : 0.28));
  const side = middle * 0.62;

  return (
    <ScrollView
      className="flex-1 bg-app"
      bounces={false}
      contentContainerStyle={{ flexGrow: 1, flexDirection: beside ? "row" : "column", paddingBottom: beside ? 0 : insets.bottom + 20 }}
    >
      {material ? (
        <View className={beside ? "overflow-hidden" : "flex-1 overflow-hidden rounded-b-2xl"} style={beside ? { width } : { minHeight: height * 0.4 }}>
          <PartyPhoto category="house" coverUrl={HERO} width={width} height={beside ? height : height * 0.5} />
        </View>
      ) : (
      <View
        className={cn("flex-row items-end justify-center gap-4 overflow-hidden bg-brand-soft", !beside && "flex-1")}
        style={{ width: beside ? width : undefined, paddingTop: insets.top + 32, minHeight: middle * 1.5 + insets.top + 32 }}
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
      )}

      <View className={beside ? "flex-1 items-center justify-center px-10" : undefined}>
      <View className={beside ? "w-full max-w-[440px] gap-7" : "gap-7 px-6 pt-7"}>
        <View className="gap-2">
          <AppText variant="hero" className={material ? "text-[45px] leading-[52px]" : "text-[60px] leading-[58px]"}>
            {copy.welcome.tipsy}
          </AppText>
          <AppText variant="heading">{copy.welcome.behindOneOfThese}</AppText>
          <AppText className="text-ink-dim">
            {copy.welcome.findPartiesNearYou}
          </AppText>
        </View>
        <View className="gap-3">
          <Button
            title={copy.welcome.createAccount}
            size="lg"
            fullWidth
            onPress={() => router.push("/(auth)/register")}
          />
          <Button
            title={copy.welcome.signIn}
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => router.push("/(auth)/login")}
          />
          <View className="mt-1 gap-2">
            <Button
              title={copy.welcome.lookAroundFirst}
              variant="ghost"
              size="lg"
              fullWidth
              loading={demo.busy}
              onPress={() => demo.run()}
            />
            <AppText variant="caption" className="text-center">
              {copy.welcome.aMadeUpAthens}
            </AppText>
          </View>
        </View>
      </View>
      </View>
    </ScrollView>
  );
}
