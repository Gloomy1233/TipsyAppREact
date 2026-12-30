import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { z } from "zod";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, Input, Sheet } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { copy } from "@/copy";

/** For a forgotten password. Starts with the email that was already typed. */
export function ResetSheet({ visible, email, onClose }: { visible: boolean; email: string; onClose: () => void }) {
  const [address, setAddress] = useState(email);
  const [wrong, setWrong] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const send = useAction(useAuthStore.getState().sendPasswordReset, { title: copy.resetSheet.couldntSendTheEmail });

  useEffect(() => {
    if (!visible) return;
    setAddress(email);
    setWrong(false);
    setSentTo(null);
    // Only when it opens: what is typed in here stays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const submit = async () => {
    const to = address.trim();
    const ok = z.string().email().safeParse(to).success;
    setWrong(!ok);
    if (ok && (await send.run(to))) setSentTo(to);
  };

  return (
    <Sheet visible={visible} onClose={onClose} label={copy.resetSheet.chooseANewPassword}>
      {sentTo ? (
        <View className="gap-2" accessibilityLiveRegion="polite">
          <Icon name="mail" size={36} playOnMount />
          <AppText variant="heading">{copy.resetSheet.checkYourInbox}</AppText>
          <AppText className="text-ink-dim">
            {copy.resetSheet.ifHasAnAccount(sentTo)}
          </AppText>
          <Button title={copy.resetSheet.backToSignIn} variant="secondary" size="lg" className="mt-4" onPress={onClose} />
        </View>
      ) : (
        <View className="gap-5">
          <View className="gap-1.5">
            <AppText variant="heading">{copy.resetSheet.forgotYourPassword}</AppText>
            <AppText className="text-ink-dim">{copy.resetSheet.wellEmailYouA}</AppText>
          </View>
          <Input
            label={copy.resetSheet.yourEmail}
            placeholder={copy.common.emailExample}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={submit}
            value={address}
            onChangeText={(t) => {
              setAddress(t);
              setWrong(false);
            }}
            error={wrong ? copy.common.enterAValidEmail : (send.error ?? undefined)}
          />
          <Button title={copy.resetSheet.sendTheLink} size="lg" icon="mail" loading={send.busy} onPress={submit} />
        </View>
      )}
    </Sheet>
  );
}
