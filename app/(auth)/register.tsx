import React from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { useRouter } from "expo-router";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AtSign, LockKeyhole, Mail, User } from "lucide-react-native";
import { getApi, setPreferDemoBackend } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { handleFromName } from "@/utils/format";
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
  displayName: z.string().min(2, "Tell us your name").max(40),
  handle: z
    .string()
    .min(3, "At least 3 characters")
    .max(18)
    .regex(/^[a-z0-9._]+$/, "Lowercase letters, numbers, . and _ only"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});

type FormValues = z.infer<typeof schema>;

export default function Register() {
  const router = useRouter();
  const toast = useToast();
  const { palette } = useTheme();
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: "", handle: "", email: "", password: "" },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      setPreferDemoBackend(false);
      useAuthStore.getState().restart();
      const available = await getApi().isHandleAvailable(values.handle);
      if (!available) {
        setError("handle", { message: "That handle is taken" });
        return;
      }
      await getApi().signUp({
        email: values.email.trim(),
        password: values.password,
        displayName: values.displayName.trim(),
        handle: values.handle,
        role: "both",
        age: null,
        interests: [],
      });
      router.replace("/(auth)/onboarding");
    } catch (e) {
      toast.show("error", "Could not create account", (e as Error).message);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-app"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header title="" />
      <Screen safeTop={false} scroll>
        <AppText variant="title">Join the party</AppText>
        <AppText variant="caption" className="mt-1">
          One profile for every night out.
        </AppText>

        <View className="mt-8 gap-5">
          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Name"
                placeholder="Alex Papadopoulos"
                autoComplete="name"
                icon={<User size={17} color={palette.inkFaint} />}
                value={value}
                onChangeText={(t) => {
                  onChange(t);
                  setValue("handle", handleFromName(t), {
                    shouldValidate: false,
                  });
                }}
                onBlur={onBlur}
                error={errors.displayName?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="handle"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Handle"
                placeholder="alexp"
                autoCapitalize="none"
                icon={<AtSign size={17} color={palette.inkFaint} />}
                value={value}
                onChangeText={(t) => onChange(t.toLowerCase())}
                onBlur={onBlur}
                error={errors.handle?.message}
                hint="How friends find you on Tipsy"
              />
            )}
          />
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
                placeholder="Minimum 8 characters"
                password
                autoComplete="new-password"
                icon={<LockKeyhole size={17} color={palette.inkFaint} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />
          <Button
            title="Create account"
            size="lg"
            fullWidth
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
            className="mt-2"
          />
          <AppText variant="micro" className="px-4 text-center">
            By joining you agree to keep it fun, keep it safe and respect
            hosts&apos; house rules.
          </AppText>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
