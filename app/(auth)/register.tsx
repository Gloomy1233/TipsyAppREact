import React, { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { AccountFields, PERSON_FIELDS, PersonFields, useHandleCheck, useProfileForm } from "@/components/auth/ProfileForm";
import { LegalLinks } from "@/components/auth/LegalLinks";
import { AppText, BottomBar, Button, Header, KeyboardSpace, Screen, StepBar } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

const STEPS = [
  { title: copy.register.whosComing, text: copy.register.thisIsWhatHosts },
  { title: copy.register.yourKey, text: copy.register.soYouCanCome },
] as const;

/** Two short questions, one screen each: who you are, and how you get back in. */
export default function Register() {
  const [step, setStep] = useState<0 | 1>(0);
  const form = useProfileForm(true);
  const handle = useHandleCheck(form);
  // The navigator moves on by itself once someone is signed in.
  const signUp = useAction(useAuthStore.getState().signUp, { title: copy.register.couldntCreateYourAccount });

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
          <View className="mt-6 gap-3">
            <AppText variant="caption">{copy.register.byJoiningYouAgree}</AppText>
            <LegalLinks />
          </View>
        ) : null}
      </Screen>
      <BottomBar>
        {step === 0 ? (
          <Button title={copy.register.continue} size="lg" className="flex-1" onPress={next} />
        ) : (
          <Button title={copy.register.createAccount} size="lg" className="flex-1" loading={signUp.busy} onPress={submit} />
        )}
      </BottomBar>
    </KeyboardSpace>
  );
}
