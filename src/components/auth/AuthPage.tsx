import React from "react";
import { ScrollView, View } from "react-native";
import { AppText, BottomBar, Header, KeyboardSpace, Screen, StepBar } from "@/components/ui";
import { useWayIn } from "@/hooks/useFrame";

interface AuthPageProps {
  title: string;
  text: string;
  /** There is nothing before this page. */
  first?: boolean;
  onBack?: () => void;
  steps?: { at: number; of: number; name: string };
  /** What the page is for. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Signing in and making an account. On a phone the button waits at the foot,
 * under the thumb. With more room it comes right after the last field, and the
 * whole thing stands in the middle, as a mouse and a large window want it.
 */
export function AuthPage({ title, text, first = false, onBack, steps, action, children }: AuthPageProps) {
  const phone = useWayIn() === "phone";
  const bar = (className: string) => (steps ? <StepBar step={steps.at} of={steps.of} name={steps.name} className={className} /> : null);
  const words = (
    <View className={first && phone ? "gap-1.5 pb-7 pt-8" : "gap-1.5 pb-7 pt-4"}>
      <AppText variant="title">{title}</AppText>
      <AppText className="text-ink-dim">{text}</AppText>
    </View>
  );

  if (phone)
    return (
      <KeyboardSpace>
        {first ? null : <Header onBack={onBack} />}
        {bar("px-5 pb-2")}
        <Screen safeTop={first} scroll>
          {words}
          {children}
        </Screen>
        {action ? <BottomBar>{action}</BottomBar> : null}
      </KeyboardSpace>
    );

  return (
    <KeyboardSpace>
      {first ? null : <Header onBack={onBack} />}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // As much under it as the back button takes above, so the middle is the middle.
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingTop: first ? 32 : 0, paddingBottom: first ? 32 : 64 }}
      >
        <View className="w-full max-w-[460px] self-center px-6">
          {bar("pb-4")}
          {words}
          {children}
          {action ? <View className="mt-7 flex-row gap-2.5">{action}</View> : null}
        </View>
      </ScrollView>
    </KeyboardSpace>
  );
}
