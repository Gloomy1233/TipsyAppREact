import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ResetSheet } from "@/components/auth/ResetSheet";
import { AppText, BottomBar, Button, Header, Input, KeyboardSpace, Screen } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useAuthStore } from "@/store/authStore";
import { copy } from "@/copy";

const schema = z.object({
  email: z.string().trim().email(copy.common.enterAValidEmail),
  password: z.string().min(1, copy.login.enterYourPassword),
});

type FormValues = z.infer<typeof schema>;

export default function Login() {
  const router = useRouter();
  const [forgot, setForgot] = useState(false);
  const {
    control,
    handleSubmit,
    getValues,
    setFocus,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  // The navigator moves on by itself once someone is signed in.
  const signIn = useAction(useAuthStore.getState().signIn, { title: copy.login.couldntSignYouIn });
  const submit = handleSubmit(({ email, password }) => signIn.run(email.trim(), password));

  return (
    <KeyboardSpace>
      <Header />
      <Screen safeTop={false} scroll>
        <View className="gap-1.5 pb-7 pt-4">
          <AppText variant="title">{copy.login.welcomeBack}</AppText>
          <AppText className="text-ink-dim">{copy.login.theCityKeptPartying}</AppText>
        </View>
        <View className="gap-5">
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value, ref } }) => (
              <Input
                ref={ref}
                label={copy.login.email}
                placeholder={copy.common.emailExample}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => setFocus("password")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value, ref } }) => (
              <Input
                ref={ref}
                label={copy.login.password}
                placeholder="••••••••"
                password
                autoCapitalize="none"
                autoComplete="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />
          <View className="flex-row flex-wrap gap-2.5">
            <Button title={copy.login.forgotPassword} variant="ghost" size="sm" onPress={() => setForgot(true)} />
            <Button
              title={copy.login.imNewHere}
              variant="ghost"
              size="sm"
              onPress={() => router.replace("/(auth)/register")}
            />
          </View>
        </View>
      </Screen>
      <BottomBar>
        <Button title={copy.login.signIn} size="lg" className="flex-1" loading={signIn.busy} onPress={submit} />
      </BottomBar>
      <ResetSheet visible={forgot} email={getValues("email")} onClose={() => setForgot(false)} />
    </KeyboardSpace>
  );
}
