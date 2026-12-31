import React from "react";
import { View } from "react-native";
import { PersonFields, useHandleCheck, useProfileForm } from "@/components/auth/ProfileForm";
import { LegalLinks } from "@/components/auth/LegalLinks";
import { AppText, BottomBar, Button, KeyboardSpace, Screen } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { copy } from "@/copy";

/** For an account whose profile was never written, because the connection dropped at sign-up. */
export default function FinishProfile() {
  const { userId, signOut } = useAuthStore();
  const form = useProfileForm(false);
  const handle = useHandleCheck(form);
  const save = useAction(getApi().createProfile, { title: copy.finishProfile.couldntSaveYourProfile });
  const leave = useAction(signOut);

  const submit = form.handleSubmit(({ displayName, handle: chosen, birthDate }) => {
    if (userId && !handle.taken)
      save.run(userId, { displayName, handle: chosen, birthDate, role: "both", interests: [] });
  });

  return (
    <KeyboardSpace>
      <Screen scroll>
        <View className="gap-1.5 pb-7 pt-8">
          <AppText variant="title">{copy.finishProfile.almostIn}</AppText>
          <AppText className="text-ink-dim">
            {copy.finishProfile.yourAccountIsReady}
          </AppText>
        </View>
        <PersonFields form={form} handle={handle} />
        <View className="mt-6 gap-3">
          <AppText variant="caption">{copy.finishProfile.bySavingYouAgree}</AppText>
          <LegalLinks />
        </View>
        <Button
          title={copy.finishProfile.signOut}
          variant="ghost"
          size="sm"
          className="mt-8 self-start"
          loading={leave.busy}
          onPress={() => leave.run()}
        />
      </Screen>
      <BottomBar>
        <Button title={copy.finishProfile.saveAndContinue} size="lg" className="flex-1" loading={save.busy} onPress={submit} />
      </BottomBar>
    </KeyboardSpace>
  );
}
