import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Controller, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BirthDateField, Input } from "@/components/ui";
import { getApi } from "@/services/api";
import { ageOn, MIN_AGE } from "@/utils/age";
import { handleFromName } from "@/utils/format";
import { copy } from "@/copy";

const HANDLE = /^[a-z0-9._]{3,18}$/;

const person = {
  displayName: z.string().trim().min(2, copy.profileForm.tellUsYourName).max(40, copy.profileForm.upTo40Characters),
  handle: z
    .string()
    .min(3, copy.profileForm.atLeast3Characters)
    .max(18, copy.profileForm.upTo18Characters)
    .regex(HANDLE, copy.profileForm.lowercaseLettersNumbersAnd),
  birthDate: z
    .number()
    .nullable()
    .refine((d) => d !== null, copy.profileForm.pickYourBirthday)
    .refine((d) => d === null || ageOn(d) >= MIN_AGE, copy.profileForm.tipsyIsForAges(MIN_AGE)),
};

const personOnly = z.object({ ...person, email: z.string(), password: z.string() });
const withAccount = z.object({
  ...person,
  email: z.string().trim().email(copy.common.enterAValidEmail),
  password: z.string().min(8, copy.profileForm.atLeast8Characters),
});

export type ProfileValues = z.input<typeof withAccount>;
export const PERSON_FIELDS = ["displayName", "handle", "birthDate"] as const;

/** Who someone is, at sign-up or later when sign-up was cut off. */
export function useProfileForm(newAccount: boolean) {
  return useForm<ProfileValues>({
    resolver: zodResolver(newAccount ? withAccount : personOnly),
    // Told when they leave a field, and gone as soon as they touch it again.
    mode: "onBlur",
    defaultValues: { displayName: "", handle: "", birthDate: null, email: "", password: "" },
  });
}

type Form = UseFormReturn<ProfileValues>;

/** Whether someone has this handle already, asked once the typing pauses. */
export function useHandleCheck(form: Form) {
  const handle = useWatch({ control: form.control, name: "handle" });
  const [settled, setSettled] = useState(handle);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(handle), 400);
    return () => clearTimeout(timer);
  }, [handle]);
  const wellFormed = HANDLE.test(handle);
  const { data: free, isFetching } = useQuery({
    queryKey: ["handle", settled],
    queryFn: () => getApi().isHandleAvailable(settled),
    enabled: HANDLE.test(settled),
    // Without a signal nobody is stopped here: signing up checks it again.
    retry: false,
    staleTime: 30_000,
  });
  const current = settled === handle;
  return {
    checking: wellFormed && (!current || isFetching),
    taken: wellFormed && current && free === false,
    free: wellFormed && current && free === true,
  };
}

/** Name, handle and birthday. */
export function PersonFields({ form, handle }: { form: Form; handle: ReturnType<typeof useHandleCheck> }) {
  const { control, setValue, clearErrors, formState } = form;
  const { errors, dirtyFields } = formState;
  return (
    <View className="gap-5">
      <Controller
        control={control}
        name="displayName"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            label={copy.profileForm.name}
            placeholder={copy.profileForm.alexPapadopoulos}
            autoComplete="name"
            maxLength={40}
            value={value}
            onChangeText={(t) => {
              onChange(t);
              clearErrors("displayName");
              // Suggested, until they write one themselves.
              if (dirtyFields.handle) return;
              setValue("handle", handleFromName(t));
              clearErrors("handle");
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
            label={copy.profileForm.handle}
            placeholder={copy.profileForm.alexp}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={18}
            icon="at"
            value={value}
            onChangeText={(t) => {
              onChange(t.toLowerCase());
              clearErrors("handle");
            }}
            onBlur={onBlur}
            busy={handle.checking}
            error={errors.handle?.message ?? (handle.taken ? copy.profileForm.someoneHasThatOne : undefined)}
            hint={handle.free ? copy.profileForm.itsYoursIfYou : copy.profileForm.howFriendsFindYou}
          />
        )}
      />
      <Controller
        control={control}
        name="birthDate"
        render={({ field: { onChange, value } }) => (
          <BirthDateField
            value={value}
            onChange={(day) => {
              onChange(day);
              clearErrors("birthDate");
            }}
            error={errors.birthDate?.message}
            hint={copy.profileForm.onlyYourAgeIs}
          />
        )}
      />
    </View>
  );
}

/** Email and password. */
export function AccountFields({ form, onSubmit }: { form: Form; onSubmit: () => void }) {
  const {
    control,
    setFocus,
    clearErrors,
    formState: { errors },
  } = form;
  return (
    <View className="gap-5">
      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <Input
            ref={ref}
            label={copy.profileForm.email}
            placeholder={copy.common.emailExample}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus("password")}
            value={value}
            onChangeText={(t) => {
              onChange(t);
              clearErrors("email");
            }}
            onBlur={onBlur}
            error={errors.email?.message}
            hint={copy.profileForm.onlyForSigningIn}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <Input
            ref={ref}
            label={copy.profileForm.password}
            placeholder={copy.profileForm.minimum8Characters}
            password
            autoCapitalize="none"
            autoComplete="new-password"
            returnKeyType="go"
            onSubmitEditing={onSubmit}
            value={value}
            onChangeText={(t) => {
              onChange(t);
              clearErrors("password");
            }}
            onBlur={onBlur}
            error={errors.password?.message}
          />
        )}
      />
    </View>
  );
}
