import React from "react";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { AppText, Button, KeyboardSpace, Screen } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

/** For an account whose profile was never written, because the connection dropped at sign-up. */
export default function FinishProfile() {
  const { userId, signOut } = useAuthStore();
  const save = useAction(getApi().createProfile, { title: "Couldn't save your profile" });
  const leave = useAction(signOut);

  return (
    <KeyboardSpace>
      <Screen scroll>
        <AppText variant="title">Almost in</AppText>
        <AppText variant="caption" className="mt-1">
          Your account is ready, but the connection dropped before your profile was. Tell us who you
          are and the night is yours.
        </AppText>
        <ProfileForm
          newAccount={false}
          submitTitle="Save and continue"
          busy={save.busy}
          onSubmit={({ displayName, handle, birthDate, role, interests }) =>
            userId && save.run(userId, { displayName, handle, birthDate, role, interests })
          }
        />
        <Button
          title="Sign out"
          variant="ghost"
          fullWidth
          className="mt-3"
          loading={leave.busy}
          onPress={() => leave.run()}
        />
      </Screen>
    </KeyboardSpace>
  );
}
