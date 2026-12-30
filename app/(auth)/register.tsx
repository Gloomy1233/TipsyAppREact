import React from "react";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { AppText, Header, KeyboardSpace, Screen } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";

export default function Register() {
  // The navigator moves on by itself once someone is signed in.
  const signUp = useAction(useAuthStore.getState().signUp, { title: "Couldn't create your account" });

  return (
    <KeyboardSpace>
      <Header title="" />
      <Screen safeTop={false} scroll>
        <AppText variant="title">Join the party</AppText>
        <AppText variant="caption" className="mt-1">
          One profile for every night out.
        </AppText>
        <ProfileForm
          newAccount
          submitTitle="Create account"
          busy={signUp.busy}
          onSubmit={(input) => signUp.run(input)}
        />
        <AppText variant="micro" className="mt-5 px-4 text-center">
          By joining you agree to keep it fun, keep it safe and respect hosts&apos; house rules.
        </AppText>
      </Screen>
    </KeyboardSpace>
  );
}
