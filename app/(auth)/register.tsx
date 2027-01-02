import React, { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { AuthPage } from "@/components/auth/AuthPage";
import { AccountFields, PERSON_FIELDS, PersonFields, useHandleCheck, useProfileForm } from "@/components/auth/ProfileForm";
import { LegalLinks } from "@/components/auth/LegalLinks";
import { AppText, Button } from "@/components/ui";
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
    <AuthPage
      title={STEPS[step].title}
      text={STEPS[step].text}
      onBack={step === 0 ? goBack : () => setStep(0)}
      steps={{ at: step, of: STEPS.length, name: STEPS[step].title }}
      action={
        step === 0 ? (
          <Button title={copy.register.continue} size="lg" className="flex-1" onPress={next} />
        ) : (
          <Button title={copy.register.createAccount} size="lg" className="flex-1" loading={signUp.busy} onPress={submit} />
        )
      }
    >
      {step === 0 ? <PersonFields form={form} handle={handle} /> : <AccountFields form={form} onSubmit={submit} />}
      {step === 1 ? (
        <View className="mt-6 gap-3">
          <AppText variant="caption">{copy.register.byJoiningYouAgree}</AppText>
          <LegalLinks />
        </View>
      ) : null}
    </AuthPage>
  );
}
