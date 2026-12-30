import React, { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { AccountFields, PERSON_FIELDS, PersonFields, useHandleCheck, useProfileForm } from "@/components/auth/ProfileForm";
import { AppText, BottomBar, Button, Header, KeyboardSpace, Screen, StepBar } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { goBack } from "@/utils/goBack";

const STEPS = [
  { title: "Who's coming?", text: "This is what hosts see when you ask for a spot." },
  { title: "Your key", text: "So you can come back, on any phone." },
] as const;

/** Two short questions, one screen each: who you are, and how you get back in. */
export default function Register() {
  const [step, setStep] = useState<0 | 1>(0);
  const form = useProfileForm(true);
  const handle = useHandleCheck(form);
  // The navigator moves on by itself once someone is signed in.
  const signUp = useAction(useAuthStore.getState().signUp, { title: "Couldn't create your account" });

  // Android's own back button does the same as ours.
  useEffect(() => {
    if (step === 0) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep(0);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const next = async () => {
    if ((await form.trigger(PERSON_FIELDS)) && !handle.taken) setStep(1);
  };
  const submit = form.handleSubmit(({ birthDate, ...values }) =>
    signUp.run({ ...values, birthDate, email: values.email.trim(), role: "both", interests: [] }),
  );

  return (
    <KeyboardSpace>
      <Header onBack={step === 0 ? goBack : () => setStep(0)} />
      <StepBar step={step} of={STEPS.length} name={STEPS[step].title} className="px-5 pb-2" />
      <Screen safeTop={false} scroll>
        <View className="gap-1.5 pb-7 pt-4">
          <AppText variant="title">{STEPS[step].title}</AppText>
          <AppText className="text-ink-dim">{STEPS[step].text}</AppText>
        </View>
        {step === 0 ? <PersonFields form={form} handle={handle} /> : <AccountFields form={form} onSubmit={submit} />}
        {step === 1 ? (
          <AppText variant="caption" className="mt-6">
            By joining you agree to keep it fun, keep it safe and respect hosts&apos; house rules.
          </AppText>
        ) : null}
      </Screen>
      <BottomBar>
        {step === 0 ? (
          <Button title="Continue" size="lg" className="flex-1" onPress={next} />
        ) : (
          <Button title="Create account" size="lg" className="flex-1" loading={signUp.busy} onPress={submit} />
        )}
      </BottomBar>
    </KeyboardSpace>
  );
}
