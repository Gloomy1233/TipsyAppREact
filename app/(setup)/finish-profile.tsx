import React from "react";
import { View } from "react-native";
import { PersonFields, useHandleCheck, useProfileForm } from "@/components/auth/ProfileForm";
import { AppText, BottomBar, Button, KeyboardSpace, Screen } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

/** For an account whose profile was never written, because the connection dropped at sign-up. */
export default function FinishProfile() {
  const { userId, signOut } = useAuthStore();
  const form = useProfileForm(false);
  const handle = useHandleCheck(form);
  const save = useAction(getApi().createProfile, { title: "Couldn't save your profile" });
  const leave = useAction(signOut);

  const submit = form.handleSubmit(({ displayName, handle: chosen, birthDate }) => {
    if (userId && !handle.taken)
      save.run(userId, { displayName, handle: chosen, birthDate, role: "both", interests: [] });
  });

  return (
    <KeyboardSpace>
      <Screen scroll>
        <View className="gap-1.5 pb-7 pt-8">
          <AppText variant="title">Almost in</AppText>
          <AppText className="text-ink-dim">
            Your account is ready, but the connection dropped before your profile was. Tell us who you are and the
            night is yours.
          </AppText>
        </View>
        <PersonFields form={form} handle={handle} />
        <Button
          title="Sign out"
          variant="ghost"
          size="sm"
          className="mt-8 self-start"
          loading={leave.busy}
          onPress={() => leave.run()}
        />
      </Screen>
      <BottomBar>
        <Button title="Save and continue" size="lg" className="flex-1" loading={save.busy} onPress={submit} />
      </BottomBar>
    </KeyboardSpace>
  );
}
