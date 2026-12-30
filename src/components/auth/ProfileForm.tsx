import React from "react";
import { View } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AtSign, LockKeyhole, Mail, User } from "lucide-react-native";
import { BirthDateField, Button, Input } from "@/components/ui";
import type { ProfileInput } from "@/services/api";
import { useTheme } from "@/theme/ThemeProvider";
import { ageOn, MIN_AGE } from "@/utils/age";
import { handleFromName } from "@/utils/format";

const profileShape = {
  displayName: z.string().trim().min(2, "Tell us your name").max(40, "Up to 40 characters"),
  handle: z
    .string()
    .min(3, "At least 3 characters")
    .max(18, "Up to 18 characters")
    .regex(/^[a-z0-9._]+$/, "Lowercase letters, numbers, . and _ only"),
  birthDate: z
    .number()
    .nullable()
    .refine((d) => d !== null, "Pick your birthday")
    .refine((d) => d === null || ageOn(d) >= MIN_AGE, `Tipsy is for ages ${MIN_AGE} and up`),
};

const profileOnly = z.object({ ...profileShape, email: z.string(), password: z.string() });
const withAccount = z.object({
  ...profileShape,
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});

type FormValues = z.input<typeof withAccount>;

interface Props {
  /** Also asks for an email and a password. */
  newAccount: boolean;
  submitTitle: string;
  busy: boolean;
  onSubmit: (input: ProfileInput & { email: string; password: string }) => void;
}

/** Name, handle and birthday: at sign-up, or later when sign-up was cut off. */
export function ProfileForm({ newAccount, submitTitle, busy, onSubmit }: Props) {
  const { palette } = useTheme();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<FormValues>({
    resolver: zodResolver(newAccount ? withAccount : profileOnly),
    defaultValues: { displayName: "", handle: "", birthDate: null, email: "", password: "" },
  });
  const faint = palette.inkFaint;

  return (
    <View className="mt-8 gap-5">
      <Controller
        control={control}
        name="displayName"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            label="Name"
            placeholder="Alex Papadopoulos"
            autoComplete="name"
            maxLength={40}
            icon={<User size={17} color={faint} />}
            value={value}
            onChangeText={(t) => {
              onChange(t);
              // Suggested, until they write one themselves.
              if (!dirtyFields.handle) setValue("handle", handleFromName(t));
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
            autoCorrect={false}
            maxLength={18}
            icon={<AtSign size={17} color={faint} />}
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
        name="birthDate"
        render={({ field: { onChange, value } }) => (
          <BirthDateField
            value={value}
            onChange={onChange}
            error={errors.birthDate?.message}
            hint="Only your age is shown. You can't change this later."
          />
        )}
      />
      {newAccount && (
        <>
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
                icon={<Mail size={17} color={faint} />}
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
                autoCapitalize="none"
                autoComplete="new-password"
                icon={<LockKeyhole size={17} color={faint} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />
        </>
      )}
      <Button
        title={submitTitle}
        size="lg"
        fullWidth
        loading={busy}
        onPress={handleSubmit(({ birthDate, ...values }) => {
          // The form doesn't get here without one.
          if (birthDate === null) return;
          onSubmit({ ...values, birthDate, email: values.email.trim(), role: "both", interests: [] });
        })}
        className="mt-2"
      />
    </View>
  );
}
