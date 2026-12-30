import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { z } from "zod";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, Input, Sheet } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";

/** For a forgotten password. Starts with the email that was already typed. */
export function ResetSheet({ visible, email, onClose }: { visible: boolean; email: string; onClose: () => void }) {
  const [address, setAddress] = useState(email);
  const [wrong, setWrong] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const send = useAction(useAuthStore.getState().sendPasswordReset, { title: "Couldn't send the email" });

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
    <Sheet visible={visible} onClose={onClose} label="Choose a new password">
      {sentTo ? (
        <View className="gap-2" accessibilityLiveRegion="polite">
          <Icon name="mail" size={36} playOnMount />
          <AppText variant="heading">Check your inbox</AppText>
          <AppText className="text-ink-dim">
            If {sentTo} has an account, a link to choose a new password is on its way. Not there in a few minutes? Look
            in spam.
          </AppText>
          <Button title="Back to sign in" variant="secondary" size="lg" className="mt-4" onPress={onClose} />
        </View>
      ) : (
        <View className="gap-5">
          <View className="gap-1.5">
            <AppText variant="heading">Forgot your password?</AppText>
            <AppText className="text-ink-dim">We&apos;ll email you a link to choose a new one.</AppText>
          </View>
          <Input
            label="Your email"
            placeholder="you@night.life"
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
            error={wrong ? "Enter a valid email" : (send.error ?? undefined)}
          />
          <Button title="Send the link" size="lg" icon="mail" loading={send.busy} onPress={submit} />
        </View>
      )}
    </Sheet>
  );
}
