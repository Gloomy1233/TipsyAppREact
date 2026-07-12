import React from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { useRouter } from "expo-router";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, LockKeyhole } from "lucide-react-native";
import { getApi, setPreferDemoBackend } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AppText,
  Button,
  Header,
  Input,
  Screen,
  useToast,
} from "@/components/ui";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "At least 6 characters"),
});

type FormValues = z.infer<typeof schema>;

export default function Login() {
  const router = useRouter();
  const toast = useToast();
  const { palette } = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      setPreferDemoBackend(false);
      useAuthStore.getState().restart();
      await getApi().signIn(values.email.trim(), values.password);
      router.replace("/");
    } catch (e) {
      toast.show("error", "Sign in failed", (e as Error).message);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-app"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header title="" transparent={false} />
      <Screen safeTop={false} scroll>
        <AppText variant="title">Welcome back</AppText>
        <AppText variant="caption" className="mt-1">
          The city kept partying while you were gone.
        </AppText>

        <View className="mt-8 gap-5">
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Email"
                placeholder="you@night.life"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                icon={<Mail size={17} color={palette.inkFaint} />}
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
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Password"
                placeholder="••••••••"
                password
                autoComplete="password"
                icon={<LockKeyhole size={17} color={palette.inkFaint} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />
          <Button
            title="Sign in"
            size="lg"
            fullWidth
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
            className="mt-2"
          />
          <Button
            title="New here? Create an account"
            variant="ghost"
            fullWidth
            onPress={() => router.replace("/(auth)/register")}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
